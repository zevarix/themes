(() => {
  "use strict";

  const catalog = JSON.parse(document.getElementById("theme-catalog").textContent);
  const licenseText = JSON.parse(document.getElementById("theme-license").textContent);
  const Workbench = globalThis.ThemeWorkbenchState;
  const root = document.documentElement;
  const storageKey = "zevarix-themes-preview:v2";
  const {
    views, defaultComparison, resolveSelection, selectionParameters: parametersForSelection,
    diceRollFaces, randomDistinctPair, randomContrastPair,
    loadFavorites, saveFavorites, paletteTags, matchesPaletteSearch, paletteTokens, catalogTokenNames,
    scopedPaletteTokens, contrastPairs, contrastRatio,
    contrastCombinations, contrastCounts, filterContrastCombinations, contrastCombinationsCsv,
    experimentTokens, applyExperimentOverrides, annotateContrastChanges, experimentImpact,
  } = ThemeExplorerState;
  const treeIndex = new Map();
  const palettes = new Map();
  const allBranches = [];
  const $ = (id) => document.getElementById(id);

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function icon(name, className = "") {
    const node = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    node.setAttribute("class", `icon ${className}`.trim());
    node.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `#icon-${name}`);
    node.append(use);
    return node;
  }

  function indexCollections(nodes, ancestry = [], parentKey = null) {
    return nodes.map((source) => {
      const branch = {
        type: "collection", key: `collection:${source.path}`, name: source.name,
        source, parentKey, trail: [...ancestry, source.name], children: [], count: 0,
      };
      treeIndex.set(branch.key, branch);
      allBranches.push(branch.key);
      branch.children = indexCollections(source.children || [], branch.trail, branch.key);
      if (source.pack) {
        for (const palette of source.pack.colorations) {
          const entry = {
            type: "palette", key: "palette:" + palette.id, name: palette.label, tags: paletteTags(source, palette),
            palette, pack: source.pack, collection: source, trail: branch.trail, parentKey: branch.key,
          };
          palettes.set(entry.key, entry);
          treeIndex.set(entry.key, entry);
          branch.children.push(entry);
        }
      }
      branch.count = branch.children.reduce((count, node) => count + (node.type === "palette" ? 1 : node.count), 0);
      return branch;
    });
  }

  const treeRoots = indexCollections(catalog.collections);
  const firstPalette = [...palettes.values()][0];
  if (!firstPalette) throw new Error("The theme catalog contains no palettes.");
  let saved = {};
  let preset = {};
  let storage = null;
  try { storage = window.localStorage; } catch { /* Some file viewers block storage access. */ }
  try { saved = JSON.parse(storage?.getItem(storageKey) || "{}"); } catch { /* Storage is optional. */ }
  try { preset = JSON.parse(root.dataset.previewPreset || "{}"); } catch { /* Invalid snapshots use defaults. */ }
  if (!saved || typeof saved !== "object") saved = {};
  if (!preset || typeof preset !== "object") preset = {};
  const defaultKey = "palette:" + firstPalette.pack.defaultColoration;
  const initialSelection = resolveSelection({ hash: location.hash, preset, saved, palettes, defaultKey });
  const state = {
    ...initialSelection,
    expanded: new Set(Array.isArray(saved.expanded) ? saved.expanded.filter((key) => allBranches.includes(key)) : []),
    treeQuery: "", tokenQuery: "", focusKey: initialSelection.key, favoritesOnly: false,
  };
  const favoriteState = loadFavorites(storage, palettes);
  const favorites = new Set(favoriteState.keys);
  let favoritesAvailable = favoriteState.available;
  const tokenNames = catalogTokenNames(palettes);
  let currentTokens = {};
  const combinationPageSize = 20;
  let combinationPage = 1;
  let combinationCache = null;
  let matchingCombinations = [];
  // Deliberately not stored in preferences, hash or palette exports.
  const experiments = new Map();
  let contrastVariant = "original";
  let lastPaletteContext = "";
  const initialExperimentMarkup = $("view-experiment").innerHTML;
  const initialContrastMarkup = $("view-contrast").innerHTML;
  let toastTimeout;
  let typeAhead = "";
  let lastTypeTime = 0;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let activeDiceRoll = null;

  function resetDiceRoll(roll, face) {
    for (const timer of roll.timers) clearTimeout(timer);
    roll.icon.dataset.diceFace = String(face);
    delete roll.button.dataset.rolling;
    roll.button.removeAttribute("aria-busy");
    roll.button.removeAttribute("aria-disabled");
    activeDiceRoll = null;
  }

  function cancelDiceRoll(view) {
    if (activeDiceRoll && (!view || activeDiceRoll.view === view)) {
      resetDiceRoll(activeDiceRoll, activeDiceRoll.initialFace);
    }
  }

  function bindDiceRoll(id, view, action) {
    const button = $(id);
    const icon = button.querySelector(".dice-icon");
    // Runtime state must not survive a copied standalone HTML snapshot.
    delete button.dataset.rolling;
    button.removeAttribute("aria-busy");
    button.removeAttribute("aria-disabled");
    button.addEventListener("click", () => {
      if (activeDiceRoll) return;
      const initialFace = Number(icon.dataset.diceFace) || 5;
      const faces = diceRollFaces(initialFace);
      if (reduceMotion.matches) {
        icon.dataset.diceFace = String(faces.at(-1));
        action();
        return;
      }
      const roll = { button, icon, view, initialFace, timers: [] };
      activeDiceRoll = roll;
      button.dataset.rolling = "";
      button.setAttribute("aria-busy", "true");
      // Keep the focused button in the keyboard order while ignoring repeat
      // activations. Other controls can supersede a pending selection.
      button.setAttribute("aria-disabled", "true");
      icon.dataset.diceFace = String(faces[0]);
      for (const [index, delay] of [70, 140, 230, 330, 440].entries()) {
        roll.timers.push(setTimeout(() => {
          if (activeDiceRoll === roll) icon.dataset.diceFace = String(faces[index + 1]);
        }, delay));
      }
      roll.timers.push(setTimeout(() => {
        if (activeDiceRoll !== roll) return;
        resetDiceRoll(roll, faces.at(-1));
        action();
      }, 560));
    });
  }

  reduceMotion.addEventListener("change", (event) => {
    if (event.matches) cancelDiceRoll();
  });

  function selectedEntry() { return palettes.get(state.key); }

  function experimentKey() { return state.key + ":" + state.mode; }

  function currentExperiment(create = false) {
    const key = experimentKey();
    if (create && !experiments.has(key)) {
      experiments.set(key, { overrides: [], history: [], variant: "original",
        foreground: "on-ink", background: "pop-1", targetForeground: "on-ink",
        targetBackground: "ink", preset: "primary", preview: "both" });
    }
    return experiments.get(key);
  }

  function contrastTokens() {
    const overrides = currentExperiment()?.overrides;
    return contrastVariant === "experiment" && overrides?.length
      ? experimentTokens(selectedEntry(), state.mode, overrides)
      : paletteTokens(selectedEntry(), state.mode);
  }

  function renderExperimentIndicator() {
    const count = currentExperiment()?.overrides.length || 0;
    $("experiment-tab-count").hidden = !count;
    $("experiment-tab-count").textContent = count ? String(count) : "";
    if (!count) contrastVariant = "original";
    $("contrast-variant-controls").hidden = !count;
    $("combination-change-field").hidden = contrastVariant !== "experiment";
    if (contrastVariant !== "experiment") $("combination-change").value = "all";
    for (const button of document.querySelectorAll("[data-contrast-variant]")) {
      button.setAttribute("aria-pressed", String(button.dataset.contrastVariant === contrastVariant));
    }
  }

  function setContrastVariant(variant) {
    contrastVariant = variant === "experiment" && currentExperiment()?.overrides.length ? "experiment" : "original";
    combinationCache = null;
    combinationPage = 1;
    $("combination-change").value = "all";
    renderExperimentIndicator();
    renderContrast();
  }

  function expandAncestors(key) {
    let node = treeIndex.get(key);
    while (node?.parentKey) {
      state.expanded.add(node.parentKey);
      node = treeIndex.get(node.parentKey);
    }
  }

  function selectionParameters() {
    return parametersForSelection(state, palettes);
  }

  function rememberSelection(updateUrl = true) {
    try {
      storage?.setItem(storageKey, JSON.stringify({ key: state.key, mode: state.mode, view: state.view, compareKey: state.compareKey, compareModeA: state.compareModeA, compareModeB: state.compareModeB, expanded: [...state.expanded] }));
    } catch { /* The explorer also works with storage disabled. */ }
    if (updateUrl) {
      try { history.replaceState(null, "", `#${selectionParameters()}`); } catch { /* Some file viewers restrict history. */ }
    }
  }

  function notify(message) {
    const toast = $("toast");
    clearTimeout(toastTimeout);
    toast.textContent = message;
    toast.classList.add("is-visible");
    toastTimeout = setTimeout(() => toast.classList.remove("is-visible"), 3400);
  }

  async function copyText(text, message = "Copied to clipboard.") {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      notify(message);
    } catch {
      $("copy-fallback").value = text;
      if (!$("copy-dialog").open) $("copy-dialog").showModal();
      $("copy-fallback").focus();
      $("copy-fallback").select();
    }
  }

  function visibleTreeItems() {
    return [...$("collection-tree").querySelectorAll('[role="treeitem"]')].filter((item) => !item.closest("[hidden]"));
  }

  function focusTreeItem(item, moveFocus = true) {
    if (!item) return;
    for (const other of $("collection-tree").querySelectorAll('[role="treeitem"]')) other.tabIndex = other === item ? 0 : -1;
    state.focusKey = item.dataset.key;
    if (moveFocus) item.focus({ preventScroll: true });
    if (moveFocus) item.querySelector(":scope > .tree-row").scrollIntoView({ block: "nearest" });
  }

  function filterTree(nodes) {
    return nodes.flatMap(node => {
      if (node.type === "palette") {
        return matchesPaletteSearch(node, state.treeQuery) && (!state.favoritesOnly || favorites.has(node.key)) ? [node] : [];
      }
      const children = filterTree(node.children);
      const count = children.reduce((total, child) => total + (child.type === "palette" ? 1 : child.count), 0);
      return children.length ? [{ ...node, children, count }] : [];
    });
  }

  function renderTree(focusKey = state.focusKey, moveFocus = false) {
    const scrollTop = $("tree-scroll").scrollTop;
    const filtered = filterTree(treeRoots);
    let labelNumber = 0;
    let matchCount = 0;
    function appendNodes(nodes, parent, depth) {
      nodes.forEach((node, position) => {
        const item = element("li", node.type === "palette" ? "tree-leaf" : "tree-branch");
        item.setAttribute("role", "treeitem");
        item.setAttribute("aria-level", String(depth));
        item.setAttribute("aria-posinset", String(position + 1));
        item.setAttribute("aria-setsize", String(nodes.length));
        item.style.setProperty("--tree-depth", String(depth));
        item.dataset.key = node.key;
        item.tabIndex = -1;
        const row = element("span", "tree-row");
        const label = element("span", "tree-label", node.name);
        label.id = `tree-label-${++labelNumber}`;
        item.setAttribute("aria-labelledby", label.id);
        if (node.type === "collection") {
          const expanded = Boolean(state.treeQuery) || state.expanded.has(node.key);
          item.setAttribute("aria-expanded", String(expanded));
          row.append(icon("chevron", "tree-chevron"), icon("folder", "tree-folder"), label, element("span", "tree-count", String(node.count)));
          const group = element("ul");
          group.setAttribute("role", "group");
          group.hidden = !expanded;
          item.append(row, group);
          appendNodes(node.children, group, depth + 1);
        } else {
          matchCount += 1;
          item.setAttribute("aria-selected", String(node.key === state.key));
          row.append(label);
          if (favorites.has(node.key)) {
            row.append(icon("star", "tree-favorite"));
            item.setAttribute("aria-description", "Saved favorite");
          }
          const swatches = element("span", "tree-pops");
          swatches.setAttribute("aria-hidden", "true");
          for (const color of node.palette.pop.slice(0, 4)) {
            const swatch = element("i");
            swatch.style.background = color.hex;
            swatches.append(swatch);
          }
          row.append(swatches);
          item.append(row);
        }
        parent.append(item);
      });
    }
    $("collection-tree").replaceChildren();
    appendNodes(filtered, $("collection-tree"), 1);
    const visible = visibleTreeItems();
    const target = visible.find((item) => item.dataset.key === focusKey) || visible.find((item) => item.dataset.key === state.key) || visible[0];
    focusTreeItem(target, moveFocus);
    $("tree-scroll").scrollTop = scrollTop;
    $("no-palettes").hidden = matchCount !== 0;
    const emptyFavorites = state.favoritesOnly && favorites.size === 0;
    $("no-palettes-text").textContent = emptyFavorites ? "No favorites yet. Save a palette to start a shortlist." : `No ${state.favoritesOnly ? "favorites" : "palettes"} match your search.`;
    $("clear-search").textContent = emptyFavorites ? "Browse all palettes" : "Clear search";
    const total = state.favoritesOnly ? favorites.size : palettes.size;
    $("palette-count").textContent = state.treeQuery ? `${matchCount} / ${total}` : `${total} ${state.favoritesOnly ? "saved" : "palettes"}`;
  }

  function activateTreeItem(item) {
    const node = treeIndex.get(item.dataset.key);
    if (node.type === "collection") {
      if (state.treeQuery) {
        state.treeQuery = "";
        $("palette-search").value = "";
        state.expanded.add(node.key);
      }
      if (item.getAttribute("aria-expanded") === "true") state.expanded.delete(node.key);
      else state.expanded.add(node.key);
      renderTree(node.key, true);
      rememberSelection(false);
    } else {
      focusTreeItem(item);
      state.key = node.key;
      applyPalette();
      if ($("palette-drawer").open) $("palette-drawer").close();
    }
  }

  $("collection-tree").addEventListener("click", (event) => {
    const row = event.target.closest(".tree-row");
    if (row) activateTreeItem(row.parentElement);
  });

  $("collection-tree").addEventListener("keydown", (event) => {
    const item = event.target.closest('[role="treeitem"]');
    if (!item) return;
    const visible = visibleTreeItems();
    const position = visible.indexOf(item);
    const node = treeIndex.get(item.dataset.key);
    if (["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End", "Enter", " "].includes(event.key)) event.preventDefault();
    if (event.key === "ArrowDown") focusTreeItem(visible[Math.min(position + 1, visible.length - 1)]);
    else if (event.key === "ArrowUp") focusTreeItem(visible[Math.max(position - 1, 0)]);
    else if (event.key === "Home") focusTreeItem(visible[0]);
    else if (event.key === "End") focusTreeItem(visible.at(-1));
    else if (event.key === "ArrowRight" && node.type === "collection") {
      if (item.getAttribute("aria-expanded") === "false") activateTreeItem(item);
      else focusTreeItem(item.querySelector(':scope > [role="group"] > [role="treeitem"]'));
    } else if (event.key === "ArrowLeft") {
      if (node.type === "collection" && item.getAttribute("aria-expanded") === "true") activateTreeItem(item);
      else focusTreeItem(visible.find((candidate) => candidate.dataset.key === node.parentKey));
    } else if (event.key === "Enter") activateTreeItem(item);
    else if (event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      typeAhead = now - lastTypeTime > 650 ? event.key.toLowerCase() : typeAhead + event.key.toLowerCase();
      lastTypeTime = now;
      const query = new Set(typeAhead).size === 1 ? typeAhead[0] : typeAhead;
      const ordered = [...visible.slice(position + 1), ...visible.slice(0, position + 1)];
      focusTreeItem(ordered.find((candidate) => treeIndex.get(candidate.dataset.key).name.toLowerCase().startsWith(query)));
    }
  });

  $("collection-tree").addEventListener("keyup", (event) => {
    if (event.key !== " ") return;
    const item = event.target.closest('[role="treeitem"]');
    if (item) { event.preventDefault(); activateTreeItem(item); }
  });

  $("palette-search").addEventListener("input", () => {
    state.treeQuery = $("palette-search").value.trim().toLowerCase();
    renderTree();
  });
  $("clear-search").addEventListener("click", () => {
    $("palette-search").value = ""; state.treeQuery = "";
    if (state.favoritesOnly && favorites.size === 0) state.favoritesOnly = false;
    renderFavoriteControls(); renderTree(); $("palette-search").focus();
  });

  function renderFavoriteControls() {
    $("favorites-count").textContent = String(favorites.size);
    $("show-all-palettes").setAttribute("aria-pressed", String(!state.favoritesOnly));
    $("show-favorites").setAttribute("aria-pressed", String(state.favoritesOnly));
    $("favorites-storage-note").hidden = favoritesAvailable;
    const selectedFavorite = favorites.has(state.key);
    $("toggle-favorite").setAttribute("aria-pressed", String(selectedFavorite));
    $("toggle-favorite").querySelector("span").textContent = "Favorite";
    $("toggle-favorite").setAttribute("aria-label", `Favorite ${selectedEntry().palette.label}`);
    $("toggle-favorite").title = selectedFavorite ? "Remove from favorites" : "Save favorite";
    for (const [slot, key] of [["a", state.compareKey], ["b", state.key]]) {
      const button = $(`favorite-comparison-${slot}`);
      const entry = palettes.get(key);
      const isFavorite = favorites.has(key);
      button.disabled = !entry;
      button.setAttribute("aria-pressed", String(isFavorite));
      button.setAttribute("aria-label", entry ? `Favorite ${entry.palette.label}, palette ${slot.toUpperCase()}` : `Favorite palette ${slot.toUpperCase()}`);
      button.title = isFavorite ? "Remove from favorites" : "Save favorite";
    }
  }

  function toggleFavorite(key) {
    if (!palettes.has(key)) return;
    const removing = favorites.has(key);
    if (removing) favorites.delete(key); else favorites.add(key);
    favoritesAvailable = saveFavorites(storage, [...favorites]);
    renderFavoriteControls();
    renderTree();
    notify(`${palettes.get(key).palette.label} ${removing ? "removed from favorites" : "saved as a favorite"}.${favoritesAvailable ? "" : " Favorites are kept for this visit."}`);
  }

  $("toggle-favorite").addEventListener("click", () => toggleFavorite(state.key));
  $("favorite-comparison-a").addEventListener("click", () => toggleFavorite(state.compareKey));
  $("favorite-comparison-b").addEventListener("click", () => toggleFavorite(state.key));
  for (const [id, favoritesOnly] of [["show-all-palettes", false], ["show-favorites", true]]) {
    $(id).addEventListener("click", () => {
      state.favoritesOnly = favoritesOnly;
      renderFavoriteControls();
      renderTree();
    });
  }

  function applyPalette(updateUrl = true) {
    cancelDiceRoll();
    const entry = selectedEntry();
    if (lastPaletteContext !== experimentKey()) {
      contrastVariant = "original";
      lastPaletteContext = experimentKey();
      combinationCache = null;
      $("experiment-status").textContent = "";
      $("experiment-transfer-status").textContent = "";
    }
    currentTokens = paletteTokens(entry, state.mode);
    renderExperimentIndicator();
    // Exported documents may already contain another palette's inline tokens.
    for (const [key, color] of Object.entries(scopedPaletteTokens(entry, state.mode, tokenNames))) root.style.setProperty(`--${key}`, color);
    root.dataset.theme = state.mode;
    root.dataset.coloration = entry.palette.id;
    root.dataset.collection = entry.collection.path;
    root.style.colorScheme = state.mode;
    $("browser-theme-color").content = currentTokens.ground;
    document.title = `${entry.palette.label} · Zevarix Themes`;
    $("palette-title").textContent = entry.palette.label;
    $("edit-palette").href = `https://themes.zevarix.com/workbench/#palette=${encodeURIComponent(entry.palette.id)}&mode=${state.mode}`;
    $("palette-description").textContent = entry.palette.source || entry.palette.inspiration || entry.collection.description || "A palette for independent interfaces.";
    $("palette-id").textContent = entry.palette.id;
    $("collection-label").textContent = entry.trail.join(" / ");
    $("palette-tags").replaceChildren(...entry.tags.map(tag => {
      const button = element("button", "palette-tag", tag);
      button.type = "button";
      button.setAttribute("aria-label", "Browse tag " + tag);
      button.addEventListener("click", () => {
        state.favoritesOnly = false;
        state.treeQuery = "tag:" + tag;
        $("palette-search").value = state.treeQuery;
        renderFavoriteControls();
        renderTree();
        if (window.matchMedia("(max-width: 950px)").matches && !$("palette-drawer").open) {
          $("open-navigator").click();
        } else $("palette-search").focus();
      });
      return button;
    }));
    $("selection-summary").textContent = `${entry.palette.label} · ${state.mode === "light" ? "Light" : "Dark"}`;
    $("breadcrumbs").replaceChildren();
    entry.trail.forEach((name, index) => {
      if (index) $("breadcrumbs").append(icon("chevron"));
      $("breadcrumbs").append(element("span", "", name));
    });
    for (const item of $("collection-tree").querySelectorAll('[aria-selected]')) item.setAttribute("aria-selected", String(item.dataset.key === state.key));
    for (const button of document.querySelectorAll(".sidebar-bottom [data-mode]")) button.setAttribute("aria-pressed", String(button.dataset.mode === state.mode));
    $("hero-swatches").replaceChildren();
    entry.palette.pop.forEach((color) => {
      const swatch = element("button", "hero-swatch");
      swatch.type = "button";
      swatch.style.background = color.hex;
      swatch.setAttribute("aria-label", `Copy ${color.label}: ${color.hex}`);
      swatch.title = `${color.label} · ${color.hex}`;
      swatch.addEventListener("click", () => copyText(color.hex, `${color.hex} copied.`));
      $("hero-swatches").append(swatch);
    });
    renderTokens();
    renderContrast();
    renderComparison();
    if (state.view === "experiment") renderExperiment();
    renderFavoriteControls();
    rememberSelection(updateUrl);
  }

  for (const button of document.querySelectorAll(".sidebar-bottom [data-mode]")) button.addEventListener("click", () => {
    state.mode = button.dataset.mode;
    applyPalette();
  });

  function selectView(view, updateUrl = true) {
    if (!views.includes(view)) return;
    if (state.view !== view) cancelDiceRoll();
    state.view = view;
    if (view === "compare" && !state.compareKey && !state.invalidComparison) {
      Object.assign(state, defaultComparison(state.key));
      renderComparison();
      renderFavoriteControls();
    }
    for (const button of document.querySelectorAll('[role="tab"]')) {
      const selected = button.dataset.view === view;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    for (const name of views) $(`view-${name}`).hidden = name !== view;
    // Keep the active tab visible horizontally without changing page scroll.
    const selectedTab = $(`tab-${view}`);
    const tabList = selectedTab.parentElement;
    const tabRect = selectedTab.getBoundingClientRect(), listRect = tabList.getBoundingClientRect();
    if (tabRect.right > listRect.right) tabList.scrollLeft += tabRect.right - listRect.right;
    else if (tabRect.left < listRect.left) tabList.scrollLeft -= listRect.left - tabRect.left;
    if (view === "contrast") renderCombinationExplorer();
    if (view === "experiment") renderExperiment();
    updateDocumentTitle();
    rememberSelection(updateUrl);
  }

  const tabs = [...document.querySelectorAll('[role="tab"]')];
  tabs.forEach((button, index) => {
    button.addEventListener("click", () => selectView(button.dataset.view));
    button.addEventListener("keydown", (event) => {
      let target;
      if (event.key === "ArrowRight") target = tabs[(index + 1) % tabs.length];
      else if (event.key === "ArrowLeft") target = tabs[(index - 1 + tabs.length) % tabs.length];
      else if (event.key === "Home") target = tabs[0];
      else if (event.key === "End") target = tabs.at(-1);
      if (target) {
        event.preventDefault();
        tabs.forEach((tab) => { tab.tabIndex = tab === target ? 0 : -1; });
        target.focus();
        target.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    });
  });
  document.querySelector('[role="tablist"]').addEventListener("focusout", (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) tabs.forEach((tab) => { tab.tabIndex = tab.getAttribute("aria-selected") === "true" ? 0 : -1; });
  });

  function renderTokens() {
    const entry = selectedEntry();
    const groups = [
      { name: "Interface", description: "Surfaces, foregrounds, borders and controls for this mode.", colors: Object.entries(entry.palette[state.mode]).map(([name, hex]) => ({ name: `--${name}`, hex })) },
      { name: "Semantic", description: "Consistent status meanings across this collection, with values tuned for each mode.", colors: Object.entries(entry.pack.semantic[state.mode]).map(([name, hex]) => ({ name: `--${name}`, hex })) },
      { name: "Signature colors", description: "Use these for decoration. Their meaning is independent of status.", colors: entry.palette.pop.map((color, index) => ({ name: `--pop-${index + 1}`, hex: color.hex, label: color.label })) },
    ];
    let count = 0;
    $("token-groups").replaceChildren();
    for (const group of groups) {
      const colors = group.colors.filter((color) => `${color.name} ${color.label || ""} ${color.hex}`.toLowerCase().includes(state.tokenQuery));
      if (!colors.length) continue;
      count += colors.length;
      const section = element("section", "token-section");
      section.append(element("h2", "", group.name), element("p", "", group.description));
      const grid = element("div", "token-grid");
      for (const color of colors) {
        const button = element("button", "token-card");
        button.type = "button";
        button.setAttribute("aria-label", `Copy ${color.name}${color.label ? `, ${color.label}` : ""}: ${color.hex}`);
        const sample = element("span", "token-color");
        sample.style.background = color.hex;
        const info = element("span", "token-info");
        const value = element("span", "token-value", color.hex.toUpperCase());
        value.append(icon("copy"));
        info.append(element("span", "token-name", color.name), value);
        button.append(sample, info);
        button.title = color.label || color.name;
        button.addEventListener("click", () => copyText(color.hex, `${color.name}: ${color.hex} copied.`));
        grid.append(button);
      }
      section.append(grid);
      $("token-groups").append(section);
    }
    $("token-count").textContent = `${count} colors`;
    $("tokens-empty").hidden = count > 0;
    $("usage-code").textContent = `<html data-theme="${state.mode}">\n  <link rel="stylesheet" href="${exportName()}.css">\n</html>\n\nbody { background: var(--ground); color: var(--ink); }\nbutton { background: var(--ink); color: var(--on-ink); }`;
  }
  $("token-search").addEventListener("input", () => {
    state.tokenQuery = $("token-search").value.trim().toLowerCase();
    renderTokens();
  });

  function ratioLabel(ratio) { return `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`; }
  function contrastBadge(ratio) {
    const badge = element("span", `badge ${ratio >= 4.5 ? "badge-success" : "badge-warning"}`);
    badge.append(icon(ratio >= 4.5 ? "check" : "warning"), document.createTextNode(ratio >= 4.5 ? "Meets 4.5:1" : "Below 4.5:1"));
    return badge;
  }

  function renderContrast() {
    const tokens = contrastTokens();
    let passed = 0;
    $("contrast-pairs").replaceChildren();
    for (const [name, foreground, background] of contrastPairs) {
      const ratio = contrastRatio(tokens[foreground], tokens[background]);
      if (ratio >= 4.5) passed += 1;
      const card = element("article", "contrast-card");
      const sample = element("div", "contrast-sample");
      sample.style.color = tokens[foreground];
      sample.style.background = tokens[background];
      sample.append(element("strong", "", "Aa"), element("p", "", "Color gives words a voice."));
      const result = element("div", "contrast-result");
      const score = element("div", "contrast-score");
      score.append(element("strong", "", ratioLabel(ratio)), contrastBadge(ratio));
      result.append(element("h3", "", name), element("p", "", `--${foreground} / --${background}`), score, element("small", "", ratio >= 3 ? "Large text: meets 3:1" : "Large text: below 3:1"));
      card.append(sample, result);
      $("contrast-pairs").append(card);
    }
    $("contrast-passed").textContent = `${passed} / ${contrastPairs.length}`;
    for (const [id, defaultToken] of [["contrast-foreground", "ink"], ["contrast-background", "card"]]) {
      const select = $(id);
      const previous = select.value;
      select.replaceChildren();
      for (const [name, hex] of Object.entries(tokens)) {
        const option = element("option", "", `--${name} · ${hex}`);
        option.value = name;
        select.append(option);
      }
      select.value = Object.hasOwn(tokens, previous) ? previous : defaultToken;
    }
    renderCustomContrast();
    if (state.view === "contrast") renderCombinationExplorer();
  }

  function renderCustomContrast() {
    cancelDiceRoll("contrast");
    const tokens = contrastTokens();
    const foreground = tokens[$("contrast-foreground").value];
    const background = tokens[$("contrast-background").value];
    const ratio = contrastRatio(foreground, background);
    $("custom-contrast-sample").style.color = foreground;
    $("custom-contrast-sample").style.background = background;
    $("custom-contrast-result").replaceChildren(element("strong", "", ratioLabel(ratio)), contrastBadge(ratio), element("span", "muted", ratio >= 3 ? "Large text: meets 3:1" : "Large text: below 3:1"));
  }
  $("contrast-foreground").addEventListener("change", renderCustomContrast);
  $("contrast-background").addEventListener("change", renderCustomContrast);
  bindDiceRoll("random-contrast", "contrast", () => {
    const foreground = $("contrast-foreground");
    const background = $("contrast-background");
    const pair = randomContrastPair(contrastTokens(), [foreground.value, background.value]);
    if (!pair) {
      notify("No other distinct color pair is available.");
      return;
    }
    [foreground.value, background.value] = pair;
    renderCustomContrast();
    notify("Random pair: " + pair[0] + " on " + pair[1] + ".");
  });

  function combinationData() {
    if (combinationCache?.key !== state.key || combinationCache?.mode !== state.mode || combinationCache?.variant !== contrastVariant) {
      const entry = selectedEntry();
      let pairs = contrastCombinations(contrastTokens(), state.mode === "dark");
      if (contrastVariant === "experiment") pairs = annotateContrastChanges(pairs, paletteTokens(entry, state.mode));
      const labels = Object.create(null);
      entry.palette.pop.forEach((color, i) => { labels[`pop-${i + 1}`] = color.label; });
      combinationCache = { key: state.key, mode: state.mode, variant: contrastVariant, pairs, labels, counts: contrastCounts(pairs) };
      combinationPage = 1;
    }
    return combinationCache;
  }

  function combinationToken(name, hex, label, role) {
    const token = element("span", "combination-token");
    const swatch = element("span", "combination-swatch");
    swatch.style.background = hex;
    swatch.setAttribute("aria-hidden", "true");
    const nameText = element("code", "", "--" + name);
    nameText.prepend(element("span", "sr-only", role + ": "));
    token.append(swatch, nameText, element("small", "", hex + (label ? " · " + label : "")));
    return token;
  }

  function combinationAction(label, iconName, action, visibleLabel = "") {
    const button = element("button", "icon-button outlined");
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.title = label;
    if (visibleLabel) button.textContent = visibleLabel;
    else button.append(icon(iconName));
    button.addEventListener("click", action);
    return button;
  }

  function loadCombination(pair) {
    $("contrast-foreground").value = pair.foreground;
    $("contrast-background").value = pair.background;
    renderCustomContrast();
    $("contrast-foreground").focus({ preventScroll: true });
    $("custom-contrast-sample").closest("section").scrollIntoView({ block: "start" });
    notify("Loaded " + pair.foreground + " on " + pair.background + ".");
  }

  function renderCombinationExplorer(resetPage = false) {
    if (resetPage) combinationPage = 1;
    const { pairs, labels, counts } = combinationData();
    const entry = selectedEntry();
    $("combination-context").textContent = entry.palette.label + " · " + (state.mode === "dark" ? "Dark" : "Light") + " · " + Object.keys(paletteTokens(entry, state.mode)).length + " tokens · " + counts.total + " unique token pairs" + (contrastVariant === "experiment" ? " · Experiment" : "");
    for (const name of ["aa", "aaa", "large"]) $(`combination-count-${name}`).textContent = String(counts[name]);
    matchingCombinations = filterContrastCombinations(pairs, {
      standard: $("combination-standard").value, query: $("combination-search").value,
      popOnly: $("combination-pop-only").checked, sort: $("combination-sort").value,
      reverse: $("combination-reverse").checked, labels,
      change: contrastVariant === "experiment" ? $("combination-change").value : "all",
    });
    const total = matchingCombinations.length;
    const pages = Math.max(1, Math.ceil(total / combinationPageSize));
    combinationPage = Math.max(1, Math.min(combinationPage, pages));
    const start = (combinationPage - 1) * combinationPageSize;
    const end = Math.min(start + combinationPageSize, total);
    $("combination-status").textContent = total + " of " + counts.total + " pairs match · " + (total ? `Showing ${start + 1}–${end}` : "No results");
    $("combination-page").textContent = `Page ${combinationPage} of ${pages}`;
    $("combination-prev").disabled = combinationPage <= 1;
    $("combination-next").disabled = combinationPage >= pages;
    $("combination-export").disabled = total === 0;
    $("combination-empty").hidden = total !== 0;
    const tbody = $("combination-rows");
    tbody.replaceChildren();
    for (const pair of matchingCombinations.slice(start, end)) {
      const row = element("tr");
      row.dataset.foreground = pair.foreground;
      row.dataset.background = pair.background;
      const specimenCell = element("td");
      const specimen = element("span", "combination-specimen", "Aa");
      specimen.setAttribute("aria-hidden", "true");
      specimen.style.color = pair.foregroundHex;
      specimen.style.background = pair.backgroundHex;
      specimenCell.append(specimen);
      const tokenCell = element("td");
      const tokens = element("span", "combination-tokens");
      tokens.append(combinationToken(pair.foreground, pair.foregroundHex, labels[pair.foreground], "Text"),
        combinationToken(pair.background, pair.backgroundHex, labels[pair.background], "Background"));
      tokenCell.append(tokens);
      const score = element("td", "combination-score");
      const classification = pair.ratio >= 7 ? "AAA text" : pair.ratio >= 4.5 ? "AA text" : pair.ratio >= 3 ? "AA large" : "Below 3:1";
      score.append(element("strong", "", ratioLabel(pair.ratio)), element("small", "", classification));
      if (contrastVariant === "experiment" && pair.affected) {
        score.append(element("small", "", "Was " + ratioLabel(pair.originalRatio) +
          (pair.aaChange === "gained" ? " · AA gained" : pair.aaChange === "lost" ? " · AA lost" : "")));
      }
      const actionCell = element("td");
      const actions = element("div", "combination-actions");
      const name = pair.foreground + " on " + pair.background;
      const variant = contrastVariant;
      actions.append(combinationAction("Try " + name, "", () => loadCombination(pair), "Try"),
        combinationAction("Experiment with " + name, "experiment", () => openExperiment(pair, variant)),
        combinationAction("Copy CSS for " + name, "copy", () => copyText(
          variant === "experiment"
            ? `/* Temporary experiment */\ncolor: ${pair.foregroundHex};\nbackground-color: ${pair.backgroundHex};`
            : `color: var(--${pair.foreground});\nbackground-color: var(--${pair.background});`,
          variant === "experiment" ? "Experimental literal colors copied." : "Color pair CSS copied.")));
      actionCell.append(actions);
      row.append(specimenCell, tokenCell, score, actionCell);
      tbody.append(row);
    }
  }

  function resetCombinationFilters() {
    $("combination-search").value = "";
    $("combination-standard").value = "aa";
    $("combination-sort").value = "highest";
    $("combination-pop-only").checked = false;
    $("combination-reverse").checked = false;
    $("combination-change").value = "all";
    combinationPage = 1;
  }

  $("jump-combinations").addEventListener("click", () => {
    $("combination-title").focus({ preventScroll: true });
    $("combination-title").closest("section").scrollIntoView({ block: "start" });
  });
  $("combination-search").addEventListener("input", () => renderCombinationExplorer(true));
  for (const id of ["combination-standard", "combination-sort", "combination-pop-only", "combination-reverse"]) {
    $(id).addEventListener("change", () => renderCombinationExplorer(true));
  }
  $("combination-reset").addEventListener("click", () => { resetCombinationFilters(); renderCombinationExplorer(); });
  $("combination-change").addEventListener("change", () => {
    if ($("combination-change").value !== "all") $("combination-standard").value = "all";
    renderCombinationExplorer(true);
  });
  for (const button of document.querySelectorAll("[data-contrast-variant]")) {
    button.addEventListener("click", () => setContrastVariant(button.dataset.contrastVariant));
  }
  $("contrast-return-experiment").addEventListener("click", () => selectView("experiment"));
  $("experiment-custom-pair").addEventListener("click", () => openExperiment({
    foreground: $("contrast-foreground").value, background: $("contrast-background").value,
  }, contrastVariant));
  $("combination-prev").addEventListener("click", () => { combinationPage--; renderCombinationExplorer(); if ($("combination-prev").disabled) $("combination-next").focus(); });
  $("combination-next").addEventListener("click", () => { combinationPage++; renderCombinationExplorer(); if ($("combination-next").disabled) $("combination-prev").focus(); });
  $("combination-export").addEventListener("click", () => {
    const entry = selectedEntry();
    if (!matchingCombinations.length) return;
    const csv = contrastCombinationsCsv(matchingCombinations, { collection: entry.collection.path, palette: entry.palette.id, mode: state.mode, variant: contrastVariant });
    download(csv, exportName() + "-" + state.mode + (contrastVariant === "experiment" ? "-experiment" : "") + "-contrast.csv", "text/csv;charset=utf-8");
    notify("Exported " + matchingCombinations.length + " contrast pairs.");
  });

  function updateDocumentTitle() {
    const pinned = palettes.get(state.compareKey);
    document.title = state.view === "compare" && pinned
      ? `${pinned.palette.label} (${state.compareModeA}) + ${selectedEntry().palette.label} (${state.compareModeB}) · Compare · Zevarix Themes`
      : `${selectedEntry().palette.label} · Zevarix Themes`;
  }

  function comparisonNotice(message = "") {
    $("comparison-status").textContent = message;
    $("comparison-status").hidden = !message;
  }

  function reportComparisonRecovery() {
    const message = state.invalidComparison ? "The shared comparison includes an unavailable palette. Pin a palette to start a new comparison." : "";
    comparisonNotice(message);
    if (message) notify(message);
  }

  function initializeSpecimen(scope, prefix, label) {
    scope.replaceChildren($("comparison-specimen").content.cloneNode(true));
    // Recolor without rebuilding inputs; each specimen has independent IDs.
    for (const node of scope.querySelectorAll("[id]")) node.id = prefix + "-" + node.id;
    for (const node of scope.querySelectorAll("label[for]")) node.htmlFor = prefix + "-" + node.htmlFor;
    scope.addEventListener("click", (event) => {
      const toggle = event.target.closest("[data-comparison-switch]");
      if (toggle) toggle.setAttribute("aria-checked", String(toggle.getAttribute("aria-checked") !== "true"));
      const action = event.target.closest("[data-comparison-action]");
      if (action) scope.querySelector(".comparison-feedback").textContent = action.dataset.comparisonAction + " · " + label;
    });
  }

  function initializeComparison() {
    for (const slot of ["a", "b"]) {
      const scope = $(`comparison-${slot}-sample`);
      initializeSpecimen(scope, slot, "Palette " + slot.toUpperCase());
      const select = $(`comparison-${slot}-select`);
      const modeKey = slot === "a" ? "compareModeA" : "compareModeB";
      for (const button of $(`comparison-${slot}-mode`).querySelectorAll("[data-mode]")) {
        button.addEventListener("click", () => {
          state[modeKey] = button.dataset.mode;
          renderComparison();
          rememberSelection();
        });
      }
      select.replaceChildren();
      const groups = new Map();
      for (const entry of palettes.values()) {
        let group = groups.get(entry.collection.path);
        if (!group) {
          group = element("optgroup");
          group.label = entry.trail.join(" / ");
          groups.set(entry.collection.path, group);
          select.append(group);
        }
        const option = element("option", "", entry.palette.label);
        option.value = entry.key;
        group.append(option);
      }
    }
  }

  function renderComparison() {
    cancelDiceRoll("compare");
    const pinned = palettes.get(state.compareKey);
    $("comparison-empty").hidden = Boolean(pinned);
    $("comparison-content").hidden = !pinned;
    const modeLabel = (mode) => mode === "dark" ? "Dark" : "Light";
    $("comparison-mode").textContent = pinned
      ? `A · ${modeLabel(state.compareModeA)} / B · ${modeLabel(state.compareModeB)}`
      : "Compare appearances";
    updateDocumentTitle();
    if (!pinned) return;
    $("swap-comparison").disabled = state.compareKey === state.key && state.compareModeA === state.compareModeB;
    for (const [slot, entry, mode] of [["a", pinned, state.compareModeA], ["b", selectedEntry(), state.compareModeB]]) {
      $(`comparison-${slot}-title`).textContent = entry.palette.label;
      $(`comparison-${slot}-trail`).textContent = entry.trail.join(" / ");
      $(`comparison-${slot}-select`).value = entry.key;
      for (const button of $(`comparison-${slot}-mode`).querySelectorAll("[data-mode]")) {
        button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
      }
      renderSpecimen($(`comparison-${slot}-sample`), entry, mode, paletteTokens(entry, mode), "Palette " + slot.toUpperCase());
    }
  }

  function renderSpecimen(scope, entry, mode, tokens, label) {
    // Missing optional colors must not inherit the other palette from :root.
    for (const [name, value] of Object.entries({ ...Object.fromEntries(tokenNames.map(name => [name, "initial"])), ...tokens })) scope.style.setProperty(`--${name}`, value);
    scope.style.colorScheme = mode;
    scope.dataset.theme = mode;
    const swatches = scope.querySelector(".comparison-pops");
    swatches.replaceChildren();
    for (const color of entry.palette.pop) {
      const swatch = element("button", "comparison-swatch");
      swatch.type = "button";
      swatch.style.background = color.hex;
      swatch.setAttribute("aria-label", `${label}: copy ${color.label}, ${color.hex}`);
      swatch.title = `${color.label} · ${color.hex}`;
      swatch.addEventListener("click", () => copyText(color.hex, `${color.hex} copied.`));
      swatches.append(swatch);
    }
    let passed = 0;
    const pairs = scope.querySelector(".comparison-contrast-pairs");
    pairs.replaceChildren();
    for (const [name, foreground, background] of contrastPairs) {
      const ratio = contrastRatio(tokens[foreground], tokens[background]);
      if (ratio >= 4.5) passed += 1;
      const pair = element("div", "comparison-pair");
      const label = element("dt", "", name);
      label.append(element("small", "", `--${foreground} / --${background}`));
      const result = element("dd");
      result.append(element("strong", "", ratioLabel(ratio)), contrastBadge(ratio), element("small", "", ratio >= 3 ? "Large text: meets 3:1" : "Large text: below 3:1"));
      pair.append(label, result);
      pairs.append(pair);
    }
    scope.querySelector(".comparison-contrast-count").textContent = `${passed} / ${contrastPairs.length} meet 4.5:1`;
  }

  function pinCurrentPalette() {
    Object.assign(state, defaultComparison(state.key));
    renderComparison();
    renderFavoriteControls();
    selectView("compare");
    comparisonNotice(`${selectedEntry().palette.label} is pinned as A. Compare light and dark, or choose another palette for B.`);
    $("comparison-b-select").focus();
  }
  $("pin-comparison").addEventListener("click", pinCurrentPalette);
  $("start-comparison").addEventListener("click", pinCurrentPalette);
  $("comparison-a-select").addEventListener("change", (event) => {
    if (!palettes.has(event.target.value)) return;
    state.compareKey = event.target.value;
    state.invalidComparison = false;
    comparisonNotice();
    renderComparison();
    renderFavoriteControls();
    rememberSelection();
  });
  $("comparison-b-select").addEventListener("change", (event) => {
    if (!palettes.has(event.target.value)) return;
    state.key = event.target.value;
    state.invalidComparison = false;
    comparisonNotice();
    expandAncestors(state.key);
    renderTree(state.key);
    applyPalette();
  });
  bindDiceRoll("random-comparison", "compare", () => {
    const pair = randomDistinctPair([...palettes.keys()], [state.compareKey, state.key]);
    if (!pair) {
      notify("No other distinct palette comparison is available.");
      return;
    }
    [state.compareKey, state.key] = pair;
    state.invalidComparison = false;
    // The dice explores the full catalog. Reveal the new B in the navigator
    // without changing the user's saved favorites or either appearance.
    state.favoritesOnly = false;
    state.treeQuery = "";
    $("palette-search").value = "";
    comparisonNotice();
    expandAncestors(state.key);
    renderTree(state.key);
    applyPalette();
    comparisonNotice("Comparing " + palettes.get(state.compareKey).palette.label + " and " + selectedEntry().palette.label + ".");
  });
  $("swap-comparison").addEventListener("click", () => {
    if (!palettes.has(state.compareKey)) return;
    [state.key, state.compareKey] = [state.compareKey, state.key];
    [state.compareModeA, state.compareModeB] = [state.compareModeB, state.compareModeA];
    comparisonNotice();
    expandAncestors(state.key);
    renderTree(state.key);
    applyPalette();
    notify("Comparison sides swapped.");
  });
  $("clear-comparison").addEventListener("click", () => {
    Object.assign(state, defaultComparison(state.key));
    comparisonNotice("Comparison reset to the current palette in light and dark.");
    renderComparison();
    renderFavoriteControls();
    rememberSelection();
  });

  const experimentPresets = {
    primary: ["on-ink", "ink"],
    card: ["ink", "card"],
    sidebar: ["sidebar-text", "sidebar"],
  };
  const roleDescriptions = {
    ink: "Main text, primary buttons, active switches and accent aliases",
    "on-ink": "Text and icons on primary actions and active controls",
    card: "Card surfaces and form fields",
    ground: "Main page and specimen backgrounds",
    panel: "Subtle panels, headers and inactive surfaces",
    "ink-2": "Secondary text and quiet controls",
    "ink-3": "Muted text and metadata",
    sidebar: "Navigation and sample header backgrounds",
    "sidebar-text": "Secondary navigation text",
    "side-strong": "Emphasized navigation text and icons",
    "side-ink": "Navigation foreground and icons",
    "ink-hover": "Hovered primary actions and accent hover",
    "sidebar-2": "Raised navigation surfaces",
    line: "Dividers and subtle borders",
    "line-2": "Control and stronger borders",
    track: "Progress track",
    "switch-off-bg": "Inactive switch track",
    "side-dim": "Muted navigation text",
    "side-line": "Navigation borders",
    detail: "Decorative interface details",
  };

  function experimentSourceTokens(session) {
    return session.variant === "experiment"
      ? experimentTokens(selectedEntry(), state.mode, session.overrides)
      : paletteTokens(selectedEntry(), state.mode);
  }

  function fillExperimentSelect(id, entries, selected, allowNone = false) {
    const select = $(id);
    select.replaceChildren();
    if (allowNone) {
      const option = element("option", "", "Do not replace");
      option.value = "";
      select.append(option);
    }
    for (const [name, label] of entries) {
      const option = element("option", "", label);
      option.value = name;
      select.append(option);
    }
    select.value = selected;
  }

  function renderExperimentChoices(session) {
    const entry = selectedEntry();
    const tokens = experimentSourceTokens(session);
    const effective = experimentTokens(entry, state.mode, session.overrides);
    const pops = Object.fromEntries(entry.palette.pop.map((color, i) => ["pop-" + (i + 1), color.label]));
    const sourceChoices = Object.entries(tokens).map(([name, hex]) => [
      name, "--" + name + " · " + hex + (Object.hasOwn(pops, name) ? " · " + pops[name] : ""),
    ]);
    const destinations = Object.keys(entry.palette[state.mode]).map(name => [name, "--" + name + " · " + effective[name]]);
    fillExperimentSelect("experiment-source-fg", sourceChoices, session.foreground);
    fillExperimentSelect("experiment-source-bg", sourceChoices, session.background);
    fillExperimentSelect("experiment-target-fg", destinations, session.targetForeground, true);
    fillExperimentSelect("experiment-target-bg", destinations, session.targetBackground, true);
    $("experiment-role-preset").value = session.preset;
    for (const button of document.querySelectorAll("[data-experiment-source]")) {
      button.setAttribute("aria-pressed", String(button.dataset.experimentSource === session.variant));
      button.disabled = button.dataset.experimentSource === "experiment" && !session.overrides.length;
    }
    updateExperimentMapping(session);
  }

  function experimentAssignments(session) {
    const tokens = experimentSourceTokens(session);
    return [
      { target: session.targetForeground, source: session.foreground, hex: tokens[session.foreground] },
      { target: session.targetBackground, source: session.background, hex: tokens[session.background] },
    ].filter(item => item.target);
  }

  function updateExperimentMapping(session) {
    const tokens = experimentSourceTokens(session);
    const foreground = tokens[session.foreground], background = tokens[session.background];
    const ratio = contrastRatio(foreground, background);
    $("experiment-pair-sample").style.color = foreground;
    $("experiment-pair-sample").style.background = background;
    $("experiment-pair-ratio").textContent = ratioLabel(ratio);
    $("experiment-pair-standard").textContent = ratio >= 7 ? "AAA normal text" : ratio >= 4.5 ? "AA normal text" : ratio >= 3 ? "AA large text" : "Below 3:1";
    const assignments = experimentAssignments(session);
    const duplicate = assignments.length === 2 && assignments[0].target === assignments[1].target;
    $("experiment-apply").disabled = !assignments.length || duplicate;
    if (duplicate) $("experiment-role-help").textContent = "Choose two different destination roles, or leave one unchanged.";
    else if (!assignments.length) $("experiment-role-help").textContent = "Choose at least one destination role.";
    else $("experiment-role-help").textContent = assignments.map(item =>
      "--" + item.target + ": " + (Object.hasOwn(roleDescriptions, item.target) ? roleDescriptions[item.target] : "This custom interface token may affect multiple components")
    ).join(" · ") + ". Overrides affect every use of the selected token, not only this example.";
  }

  function updateExperimentHistory(session, next, message) {
    if (JSON.stringify(next) === JSON.stringify(session.overrides)) {
      $("experiment-status").textContent = "No color changes to apply.";
      return;
    }
    session.history.push(session.overrides);
    if (session.history.length > 50) session.history.shift();
    session.overrides = next;
    refreshExperiment(message);
  }

  function refreshExperiment(message) {
    combinationCache = null;
    combinationPage = 1;
    const session = currentExperiment(true);
    if (!session.overrides.length) session.variant = "original";
    renderExperimentIndicator();
    renderContrast();
    renderExperiment();
    $("experiment-status").textContent = message;
  }

  function renderExperiment() {
    const entry = selectedEntry();
    const session = currentExperiment(true);
    const count = session.overrides.length;
    const appearance = state.mode === "dark" ? "Dark" : "Light";
    $("experiment-context").textContent = entry.palette.label + " · " + appearance + " · " + entry.trail.join(" / ");
    $("experiment-undo").disabled = !session.history.length;
    $("experiment-reset").disabled = !count;
    $("experiment-changes").hidden = !count;
    $("experiment-change-count").textContent = count + (count === 1 ? " role" : " roles");
    renderExperimentTransfer();
    const original = paletteTokens(entry, state.mode);
    const effective = experimentTokens(entry, state.mode, session.overrides);
    renderExperimentChoices(session);
    const list = $("experiment-override-list");
    list.replaceChildren();
    for (const item of session.overrides) {
      const row = element("div", "experiment-override-row");
      row.dataset.target = item.target;
      row.append(element("code", "", "--" + item.target),
        combinationToken(item.target, original[item.target], "Original", "Original"),
        combinationToken(item.source, item.hex, item.variant === "experiment" ? "From experiment" : "From original", "Replacement"));
      const restore = element("button", "button button-secondary", "Restore");
      restore.type = "button";
      restore.setAttribute("aria-label", "Restore " + item.target);
      restore.addEventListener("click", () => {
        updateExperimentHistory(session, session.overrides.filter(override => override.target !== item.target), "Restored --" + item.target + ".");
        $("experiment-apply").focus();
      });
      row.append(restore);
      list.append(row);
    }

    const impact = experimentImpact(entry, state.mode, session.overrides);
    const beforeChecks = impact.checks.filter(check => check.originalRatio >= 4.5).length;
    const afterChecks = impact.checks.filter(check => check.ratio >= 4.5).length;
    $("experiment-impact-summary").textContent = beforeChecks + " → " + afterChecks +
      " of " + impact.checks.length + " sample checks meet AA · " + impact.affected + " of " + impact.pairs.length + " token pairs affected";
    $("experiment-explore-impact").disabled = !count;
    const thresholds = $("experiment-thresholds");
    thresholds.replaceChildren();
    for (const record of impact.thresholds) {
      const card = element("div", "experiment-impact-card");
      card.dataset.threshold = String(record.threshold);
      const title = record.threshold === 3 ? "At least 3:1" : record.threshold === 4.5 ? "AA normal text" : "AAA normal text";
      card.append(element("span", "", title), element("strong", "", record.before + " → " + record.after),
        element("span", "", record.gained + " gained · " + record.lost + " lost"));
      thresholds.append(card);
    }
    const rows = $("experiment-check-rows");
    rows.replaceChildren();
    for (const check of impact.checks) {
      const row = element("tr");
      const name = element("td", "", check.label);
      name.append(element("code", "", "--" + check.foreground + " / --" + check.background));
      row.append(name, element("td", "", ratioLabel(check.originalRatio)), element("td", "", ratioLabel(check.ratio)),
        element("td", "", check.aaChange === "gained" ? "Gained AA" : check.aaChange === "lost" ? "Lost AA" : check.affected ? "Same status" : "Unchanged"));
      rows.append(row);
    }
    $("experiment-original-caption").textContent = entry.palette.label + " · " + appearance;
    $("experiment-edited-caption").textContent = entry.palette.label + " · " + appearance + " · " + count + (count === 1 ? " override" : " overrides");
    renderSpecimen($("experiment-original-sample"), entry, state.mode, original, "Original");
    renderSpecimen($("experiment-edited-sample"), entry, state.mode, effective, "Experiment");
    renderExperimentPreview(session);
  }

  function transferOverrides() {
    return Object.fromEntries(["light", "dark"].map(mode => [
      mode, experiments.get(state.key + ":" + mode)?.overrides || [],
    ]));
  }

  function renderExperimentTransfer() {
    const overrides = transferOverrides();
    const count = overrides.light.length + overrides.dark.length;
    $("experiment-transfer-summary").textContent = overrides.light.length + " light · " + overrides.dark.length + " dark overrides";
    $("experiment-send-workbench").disabled = !Workbench || !count || location.protocol === "file:";
    $("experiment-download-draft").disabled = !Workbench || !count;
    if (!Workbench) $("experiment-transfer-status").textContent = "This catalog does not include the Workbench transfer helper.";
    else if (location.protocol === "file:") $("experiment-transfer-status").textContent = "Offline: download the draft JSON and open it in your local Workbench.";
  }

  function experimentDraftPack() {
    const entry = selectedEntry();
    const draft = Workbench.createExperimentDraft(entry, transferOverrides(), ThemeExplorerState);
    const pack = Workbench.buildPack(draft, entry, licenseText);
    return { draft, json: JSON.stringify(pack) };
  }

  $("experiment-download-draft").addEventListener("click", () => {
    try {
      const { draft, json } = experimentDraftPack();
      download(json + "\n", draft.id + ".themes.json", "application/json");
      $("experiment-transfer-status").textContent = "Draft downloaded. Open this JSON in Workbench to continue.";
    } catch (error) { $("experiment-transfer-status").textContent = error.errors?.[0]?.message || error.message; }
  });
  $("experiment-send-workbench").addEventListener("click", () => {
    try {
      const { json } = experimentDraftPack();
      // Fragments are not sent in the HTTP request. Keep the payload bounded;
      // the ordinary portable JSON route works for large and offline drafts.
      const entry = selectedEntry();
      const params = new URLSearchParams({ palette: entry.palette.id, mode: state.mode, experiment: json });
      if (params.toString().length > 32768) {
        $("experiment-transfer-status").textContent = "This draft is too large for a direct link. Download its JSON and open it in Workbench.";
        return;
      }
      const href = new URL("workbench/", location.origin + "/");
      href.hash = params.toString();
      const link = element("a");
      link.href = href.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.append(link);
      link.click();
      link.remove();
      $("experiment-transfer-status").textContent = "Review the transfer in Workbench. If the new tab did not open, download the draft JSON instead.";
    } catch (error) { $("experiment-transfer-status").textContent = error.errors?.[0]?.message || error.message; }
  });

  function renderExperimentPreview(session) {
    $("experiment-preview-grid").dataset.preview = session.preview;
    $("experiment-original-panel").hidden = session.preview === "experiment";
    $("experiment-edited-panel").hidden = session.preview === "original";
    for (const button of document.querySelectorAll("[data-experiment-preview]")) {
      button.setAttribute("aria-pressed", String(button.dataset.experimentPreview === session.preview));
    }
  }

  function openExperiment(pair, variant) {
    const session = currentExperiment(true);
    session.variant = variant === "experiment" && session.overrides.length ? "experiment" : "original";
    session.foreground = pair.foreground;
    session.background = pair.background;
    selectView("experiment");
    $("experiment-status").textContent = "Pair selected. Choose the roles to override.";
    $("experiment-title").closest("section").scrollIntoView({ block: "start" });
    $("experiment-source-fg").focus({ preventScroll: true });
  }

  for (const button of document.querySelectorAll("[data-experiment-source]")) {
    button.addEventListener("click", () => {
      const session = currentExperiment(true);
      session.variant = button.dataset.experimentSource;
      renderExperimentChoices(session);
    });
  }
  for (const button of document.querySelectorAll("[data-experiment-preview]")) {
    button.addEventListener("click", () => {
      const session = currentExperiment(true);
      session.preview = button.dataset.experimentPreview;
      renderExperimentPreview(session);
    });
  }
  for (const [id, key] of [["experiment-source-fg", "foreground"], ["experiment-source-bg", "background"],
      ["experiment-target-fg", "targetForeground"], ["experiment-target-bg", "targetBackground"]]) {
    $(id).addEventListener("change", () => {
      const session = currentExperiment(true);
      session[key] = $(id).value;
      if (key.startsWith("target")) {
        session.preset = "custom";
        $("experiment-role-preset").value = "custom";
      }
      updateExperimentMapping(session);
    });
  }
  $("experiment-role-preset").addEventListener("change", () => {
    const session = currentExperiment(true);
    session.preset = $("experiment-role-preset").value;
    if (Object.hasOwn(experimentPresets, session.preset)) {
      [session.targetForeground, session.targetBackground] = experimentPresets[session.preset];
      renderExperimentChoices(session);
    }
  });
  $("experiment-apply").addEventListener("click", () => {
    const session = currentExperiment(true);
    try {
      const next = applyExperimentOverrides(selectedEntry(), state.mode, session.overrides, experimentAssignments(session), session.variant);
      updateExperimentHistory(session, next, "Applied to the temporary experiment.");
    } catch (error) { $("experiment-status").textContent = error.message; }
  });
  $("experiment-undo").addEventListener("click", () => {
    const session = currentExperiment(true);
    if (session.history.length) {
      session.overrides = session.history.pop();
      refreshExperiment("Undid the last change.");
      if ($("experiment-undo").disabled) $("experiment-apply").focus();
    }
  });
  $("experiment-reset").addEventListener("click", () => {
    const session = currentExperiment(true);
    updateExperimentHistory(session, [], "Restored this appearance to the original. You can undo the reset.");
    $("experiment-apply").focus();
  });
  $("experiment-jump-preview").addEventListener("click", () => {
    $("experiment-preview-title").focus({ preventScroll: true });
    $("experiment-preview-title").closest(".experiment-preview-toolbar").scrollIntoView({ block: "start" });
  });
  $("experiment-find-pair").addEventListener("click", () => {
    selectView("contrast");
    $("jump-combinations").click();
  });
  $("experiment-explore-impact").addEventListener("click", () => {
    setContrastVariant("experiment");
    resetCombinationFilters();
    $("combination-change").value = "affected";
    $("combination-standard").value = "all";
    selectView("contrast");
    $("jump-combinations").click();
  });

  const projects = [
    { id: "design", name: "Design system refresh", type: "Design systems", status: "progress", done: 8, total: 12, owner: "AM", description: "Bring the foundations together: color, type and components that feel like one system." },
    { id: "navigation", name: "Navigation patterns", type: "Interface design", status: "ready", done: 8, total: 8, owner: "JR", description: "A clear route through the everyday parts of an interface." },
    { id: "settings", name: "Account settings", type: "Interface design", status: "review", done: 6, total: 10, owner: "KL", description: "Useful preferences, clear validation and reassuring feedback." },
    { id: "ideas", name: "Ideas for later", type: "Research", status: "draft", done: 2, total: 6, owner: "AM", description: "A place to collect possibilities before choosing what comes next." },
  ];
  const statusLabels = { progress: ["In progress", "info", "info"], ready: ["Ready", "success", "check"], review: ["Needs review", "warning", "warning"], draft: ["Draft", "neutral", "folder"], archived: ["Archived", "neutral", "folder"] };
  const checkedProjects = new Set();
  let focusedProject = "design";
  let nextProjectId = 1;

  function filteredProjects() {
    const query = $("project-search").value.trim().toLowerCase();
    const status = $("project-filter").value;
    return projects.filter((project) => `${project.name} ${project.type}`.toLowerCase().includes(query) && (status === "all" || project.status === status));
  }

  function progressElement(project) {
    const group = element("div", "progress-cell");
    const progress = element("progress");
    progress.value = project.done;
    progress.max = project.total;
    progress.setAttribute("aria-label", `${project.name}: ${project.done} of ${project.total} tasks complete`);
    group.append(progress, element("span", "", `${Math.round(project.done / project.total * 100)}%`));
    return group;
  }

  function renderProjectDetail() {
    const project = projects.find((item) => item.id === focusedProject) || projects[0];
    $("detail-title").textContent = project.name;
    $("detail-description").textContent = project.description;
    $("detail-progress").replaceChildren(progressElement(project));
    $("current-focus").textContent = project.type;
    for (const row of $("project-rows").children) row.classList.toggle("is-focused", row.dataset.project === project.id);
  }

  function updateProjectSelection() {
    const visible = filteredProjects();
    const checkedVisible = visible.filter((project) => checkedProjects.has(project.id)).length;
    $("select-all-projects").checked = visible.length > 0 && checkedVisible === visible.length;
    $("select-all-projects").indeterminate = checkedVisible > 0 && checkedVisible < visible.length;
    $("select-all-projects").disabled = visible.length === 0;
    $("archive-selected").disabled = checkedProjects.size === 0;
    $("selected-count").textContent = checkedProjects.size ? String(checkedProjects.size) : "";
    for (const input of $("project-rows").querySelectorAll('input[type="checkbox"]')) input.checked = checkedProjects.has(input.dataset.project);
  }

  function renderWorkspace() {
    const visible = filteredProjects();
    $("project-rows").replaceChildren();
    for (const project of visible) {
      const row = element("tr");
      row.dataset.project = project.id;
      const checkboxCell = element("td", "checkbox-cell");
      const checkbox = element("input");
      checkbox.type = "checkbox";
      checkbox.dataset.project = project.id;
      checkbox.setAttribute("aria-label", `Select ${project.name}`);
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) checkedProjects.add(project.id); else checkedProjects.delete(project.id);
        updateProjectSelection();
      });
      checkboxCell.append(checkbox);
      const nameCell = element("td");
      const name = element("button", "project-name", project.name);
      name.type = "button";
      name.addEventListener("click", () => { focusedProject = project.id; renderProjectDetail(); });
      nameCell.append(name, element("span", "project-type", project.type));
      const statusCell = element("td");
      const [label, variant, iconName] = statusLabels[project.status];
      const badge = element("span", `badge badge-${variant}`);
      badge.append(icon(iconName), document.createTextNode(label));
      statusCell.append(badge);
      const progressCell = element("td");
      progressCell.append(progressElement(project));
      const ownerCell = element("td");
      ownerCell.append(element("span", "project-owner", project.owner));
      row.append(checkboxCell, nameCell, statusCell, progressCell, ownerCell);
      $("project-rows").append(row);
    }
    $("projects-empty").hidden = visible.length > 0;
    $("project-result-count").textContent = `${visible.length} of ${projects.length} projects`;
    $("project-count").textContent = String(projects.length);
    const done = projects.reduce((total, project) => total + project.done, 0);
    const total = projects.reduce((sum, project) => sum + project.total, 0);
    $("task-count").replaceChildren(document.createTextNode(String(done)), element("span", "", ` / ${total}`));
    updateProjectSelection();
    renderProjectDetail();
  }
  $("project-search").addEventListener("input", renderWorkspace);
  $("project-filter").addEventListener("change", renderWorkspace);
  $("reset-project-filters").addEventListener("click", () => { $("project-search").value = ""; $("project-filter").value = "all"; renderWorkspace(); });
  $("select-all-projects").addEventListener("change", () => {
    for (const project of filteredProjects()) {
      if ($("select-all-projects").checked) checkedProjects.add(project.id); else checkedProjects.delete(project.id);
    }
    updateProjectSelection();
  });
  $("archive-selected").addEventListener("click", () => {
    const count = checkedProjects.size;
    for (const project of projects) if (checkedProjects.has(project.id)) project.status = "archived";
    checkedProjects.clear();
    renderWorkspace();
    notify(`${count} sample ${count === 1 ? "project" : "projects"} archived.`);
  });

  function openProjectDialog() {
    $("project-form").reset();
    $("new-project-name").setCustomValidity("");
    $("project-dialog").showModal();
  }
  document.querySelectorAll("[data-open-project]").forEach((button) => button.addEventListener("click", openProjectDialog));
  $("open-example-dialog").addEventListener("click", openProjectDialog);
  $("new-project-name").addEventListener("input", () => $("new-project-name").setCustomValidity(""));
  $("project-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = $("new-project-name").value.trim();
    if (!name) { $("new-project-name").setCustomValidity("Enter a project name."); $("new-project-name").reportValidity(); return; }
    const project = { id: `new-${nextProjectId++}`, name, type: $("new-project-type").value, status: "draft", done: 0, total: 6, owner: "AM", description: "Your new sample project. Switch palettes to see the same content in a different light." };
    projects.push(project);
    focusedProject = project.id;
    $("project-search").value = "";
    $("project-filter").value = "all";
    renderWorkspace();
    $("project-dialog").close();
    notify(`“${name}” added to the sample workspace.`);
  });
  document.querySelectorAll("[data-close-dialog]").forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));
  $("open-confirm").addEventListener("click", () => $("confirm-dialog").showModal());
  $("confirm-demo").addEventListener("click", () => { $("confirm-dialog").close(); notify("Sample action confirmed. No data was deleted."); });
  $("sample-switch").addEventListener("click", (event) => {
    const button = event.currentTarget;
    button.setAttribute("aria-checked", String(button.getAttribute("aria-checked") !== "true"));
  });
  $("invalid-input").addEventListener("input", () => {
    const valid = $("invalid-input").value.trim().length > 0;
    $("invalid-input").setAttribute("aria-invalid", String(!valid));
    $("invalid-help").hidden = valid;
    $("invalid-input").parentElement.classList.toggle("invalid-example", !valid);
  });
  document.querySelectorAll("[data-demo-toast]").forEach((button) => button.addEventListener("click", () => notify(button.dataset.demoToast)));
  $("sample-notification").addEventListener("click", () => notify("Your sample changes are saved. This is a preview notification."));
  $("copy-sample").addEventListener("click", () => copyText("A familiar palette. A fresh perspective.", "Sample text copied."));

  $("open-navigator").addEventListener("click", () => {
    $("palette-drawer").append($("sidebar"));
    $("palette-drawer").showModal();
    $("palette-search").focus();
  });
  $("close-navigator").addEventListener("click", () => $("palette-drawer").close());
  $("palette-drawer").addEventListener("close", () => $("sidebar-host").append($("sidebar")));
  window.matchMedia("(min-width: 951px)").addEventListener("change", (event) => {
    if (event.matches && $("palette-drawer").open) $("palette-drawer").close();
  });

  function exportName() { return selectedEntry().palette.id; }

  function selectedCss() {
    const entry = selectedEntry();
    const pack = {
      ...entry.pack, defaultColoration: entry.palette.id, defaultTheme: "light",
      colorations: [entry.palette],
    };
    return ThemeCss.renderCss(pack, `${entry.trail.join(" / ")} · ${entry.palette.label}`,
      "https://github.com/zevarix/themes/blob/main/LICENSE", entry.collection.source);
  }

  function download(content, filename, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const anchor = element("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $("export-menu").open = false;
  }

  // Capture the selected original entry when opening the dialog, so a later
  // navigation cannot mix palette identity, source snapshot and export name.
  let adapterEntry, activePreviewFile = null, adapterFilesCache = null;
  let adapterAttempt = 0, adapterPreviewToken = 0;
  const adapterInputs = JSON.parse($("theme-adapter-inputs").textContent);
  const adapterArchiveName = (id, target, appearance) => id + "-" + target + (appearance === "both" ? "" : "-" + appearance) + ".zip";
  const formatBytes = n => n < 1024 ? n + " B" : (n / 1024).toFixed(1) + " KB";

  function initializeAdapterDialog() {
    const ids = Object.keys(ThemeAdapters.targets), select = $("adapter-target"), cats = [];
    select.replaceChildren();
    for (const [catId, catMeta] of Object.entries(ThemeAdapters.categories)) {
      const groupIds = ids.filter(id => ThemeAdapters.targets[id].category === catId);
      if (!groupIds.length) continue;
      cats.push(catId === "docs" ? "Docs" : catId === "frameworks" ? "CSS frameworks" : catMeta.label);
      const group = element("optgroup");
      group.label = catMeta.label;
      for (const id of groupIds) {
        const option = element("option", "", ThemeAdapters.targets[id].label);
        option.value = id;
        group.append(option);
      }
      select.append(group);
    }
    $("export-adapter-summary").textContent = ids.length + (ids.length === 1 ? " target" : " targets") + (cats.length ? " · " + cats.join(" & ") : "");
  }

  function currentAdapterOptions() {
    const target = $("adapter-target").value, appearance = $("adapter-appearance").value;
    return {
      pack: adapterEntry.pack, paletteId: adapterEntry.palette.id, target,
      collection: adapterEntry.collection.path, source: adapterEntry.collection.source, licenseText,
      creditsText: adapterInputs.credits[adapterEntry.collection.path],
      controlAssets: adapterInputs.controlAssets, modeControl: appearance === "both" && $("adapter-control").checked, appearance,
    };
  }

  function syncPreviewButtons() {
    for (const btn of $("adapter-files").querySelectorAll(".adapter-file-btn")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.file === activePreviewFile));
    }
  }

  function closeAdapterPreview(restoreFocus = false) {
    const previous = activePreviewFile;
    activePreviewFile = null;
    adapterPreviewToken++;
    $("adapter-preview").hidden = true;
    for (const id of ["adapter-preview-name", "adapter-preview-size", "adapter-preview-code"]) $(id).textContent = "";
    syncPreviewButtons();
    if (restoreFocus && previous) {
      ([...$("adapter-files").querySelectorAll(".adapter-file-btn")].find(b => b.dataset.file === previous) || $("adapter-target")).focus();
    }
  }

  async function renderAdapterPreview(name) {
    activePreviewFile = name;
    syncPreviewButtons();
    const token = ++adapterPreviewToken;
    const pre = $("adapter-preview-code").parentElement;
    pre.dataset.wrap = String(name.endsWith(".md") || name === "LICENSE");
    $("adapter-preview").hidden = false;
    $("adapter-preview-name").textContent = name;
    const options = currentAdapterOptions();
    const key = [options.paletteId, options.target, options.appearance, options.modeControl].join(":");
    if (adapterFilesCache?.key !== key) adapterFilesCache = { key, files: ThemeAdapterBundle.buildBrowserFiles(options).files };
    const { files } = adapterFilesCache;
    if (name !== "manifest.json" && Object.hasOwn(files, name)) {
      const text = files[name];
      $("adapter-preview-size").textContent = formatBytes(new TextEncoder().encode(text).length);
      $("adapter-preview-code").textContent = text;
      $("adapter-preview-copy").disabled = false;
      return;
    }
    $("adapter-preview-size").textContent = "Computing…";
    $("adapter-preview-code").textContent = "Computing SHA-256 manifest…";
    $("adapter-preview-copy").disabled = true;
    try {
      const { manifest } = await ThemeAdapterBundle.createBrowserExport(options);
      if (token !== adapterPreviewToken || !$("adapter-dialog").open) return;
      const text = JSON.stringify(manifest, null, 2) + "\n";
      $("adapter-preview-size").textContent = formatBytes(new TextEncoder().encode(text).length);
      $("adapter-preview-code").textContent = text;
      $("adapter-preview-copy").disabled = false;
    } catch (error) {
      if (token !== adapterPreviewToken || !$("adapter-dialog").open) return;
      $("adapter-preview-size").textContent = "Generated on export";
      $("adapter-preview-code").textContent = error.message;
    }
  }

  function updateAdapterDialog() {
    const target = $("adapter-target").value, appearance = $("adapter-appearance").value;
    $("adapter-control").disabled = appearance !== "both";
    $("adapter-control-row").hidden = appearance !== "both";
    const modeControl = appearance === "both" && $("adapter-control").checked;
    const platform = ThemeAdapters.targets[target];
    adapterFilesCache = null;
    $("adapter-badges").replaceChildren(
      element("span", "badge badge-neutral adapter-badge-mono", "v" + platform.version),
      element("span", "badge badge-neutral", platform.delivery),
      element("span", "badge badge-neutral" + (appearance === "both" ? " adapter-badge-mono" : ""),
        appearance === "both" ? platform.modeHook : "Fixed " + appearance),
    );
    $("adapter-compatibility").textContent = [
      platform.summary,
      appearance !== "both" ? "Fixed " + appearance + " appearance; no mode switch." : "",
      platform.compatibilityNote || "",
    ].filter(Boolean).join(" ");
    const names = [
      ...Object.keys(ThemeAdapters.renderAdapter(adapterEntry.pack, adapterEntry.palette.id, target, { modeControl, appearance })),
      "source.json", "LICENSE", "CREDITS.md", "SOURCE-CREDITS.md", "README.md", "manifest.json",
      ...(modeControl ? platform.controlAssets : []),
    ].sort();
    $("adapter-file-count").textContent = names.length + " files";
    $("adapter-archive-name").textContent = adapterArchiveName(adapterEntry.palette.id, target, appearance);
    $("adapter-files").replaceChildren(...names.map(name => {
      const item = element("li"), btn = element("button", "adapter-file-btn", name);
      btn.type = "button";
      btn.dataset.file = name;
      btn.setAttribute("aria-pressed", String(name === activePreviewFile));
      btn.addEventListener("click", () => activePreviewFile === name ? closeAdapterPreview(false) : renderAdapterPreview(name));
      item.append(btn);
      return item;
    }));
    if (activePreviewFile) {
      if (names.includes(activePreviewFile)) renderAdapterPreview(activePreviewFile);
      else closeAdapterPreview(false);
    }
  }

  function openAdapterDialog(entry) {
    adapterEntry = entry;
    adapterAttempt++;
    activePreviewFile = null;
    adapterFilesCache = null;
    adapterPreviewToken++;
    $("export-menu").open = false;
    for (const id of ["adapter-target", "adapter-appearance", "adapter-control", "adapter-download"]) $(id).disabled = false;
    $("adapter-target").value = Object.keys(ThemeAdapters.targets)[0];
    $("adapter-appearance").value = "both";
    $("adapter-control").checked = true;
    $("adapter-status").textContent = "";
    $("adapter-selection").textContent = entry.trail.join(" / ") + " · " + entry.palette.label;
    const t = entry.palette[state.mode];
    $("adapter-swatches").replaceChildren(...[t.ground, t.card, t.ink, ...entry.palette.pop.slice(0, 2).map(c => c.hex)].map(hex => {
      const dot = element("i");
      dot.style.background = hex;
      return dot;
    }));
    $("adapter-preview").hidden = true;
    updateAdapterDialog();
    $("adapter-dialog").showModal();
  }
  for (const id of ["adapter-target", "adapter-control", "adapter-appearance"]) $(id).addEventListener("change", updateAdapterDialog);
  $("adapter-preview-close").addEventListener("click", () => closeAdapterPreview(true));
  $("adapter-preview-copy").addEventListener("click", async () => {
    if (!activePreviewFile) return;
    const message = activePreviewFile + " copied.";
    await copyText($("adapter-preview-code").textContent, message);
    if ($("adapter-dialog").open) $("adapter-status").textContent = message;
  });
  $("adapter-dialog").addEventListener("close", () => {
    adapterAttempt++;
    adapterFilesCache = null;
    closeAdapterPreview(false);
    for (const id of ["adapter-target", "adapter-appearance", "adapter-control", "adapter-download"]) $(id).disabled = false;
    $("adapter-status").textContent = "";
    $("export-menu").querySelector("summary").focus();
  });
  $("adapter-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!$("adapter-dialog").open || $("adapter-download").disabled) return;
    const attempt = ++adapterAttempt, options = currentAdapterOptions();
    for (const id of ["adapter-download", "adapter-appearance", "adapter-target", "adapter-control"]) $(id).disabled = true;
    $("adapter-status").textContent = "Preparing verified export…";
    try {
      const { archive } = await ThemeAdapterBundle.createBrowserExport(options);
      if (attempt !== adapterAttempt || !$("adapter-dialog").open) return;
      download(archive, adapterArchiveName(options.paletteId, options.target, options.appearance), "application/zip");
      $("adapter-dialog").close();
      notify("Downloaded " + ThemeAdapters.targets[options.target].label + " adapter.");
    } catch (error) {
      if (attempt === adapterAttempt) $("adapter-status").textContent = error.message;
    } finally {
      if (attempt === adapterAttempt) {
        for (const id of ["adapter-download", "adapter-target", "adapter-appearance"]) $(id).disabled = false;
        $("adapter-control").disabled = $("adapter-appearance").value !== "both";
      }
    }
  });

  function standaloneDocument() {
    const snapshot = root.cloneNode(true);
    snapshot.dataset.previewPreset = JSON.stringify({ key: state.key, mode: state.mode, view: state.view, compareKey: state.compareKey, compareModeA: state.compareModeA, compareModeB: state.compareModeB });
    snapshot.querySelector("#sidebar-host").append(snapshot.querySelector("#sidebar"));
    snapshot.querySelectorAll("dialog[open], details.export-menu[open]").forEach((node) => node.removeAttribute("open"));
    snapshot.querySelector("#toast").classList.remove("is-visible");
    snapshot.querySelector("#toast").textContent = "";
    for (const button of snapshot.querySelectorAll("[data-dice-button]")) {
      if (activeDiceRoll?.button.id === button.id) {
        button.querySelector(".dice-icon").dataset.diceFace = String(activeDiceRoll.initialFace);
      }
      delete button.dataset.rolling;
      button.removeAttribute("aria-busy");
      button.removeAttribute("aria-disabled");
    }
    // A shared document carries its comparison, never the sender's personal shortlist.
    snapshot.querySelector("#collection-tree").replaceChildren();
    snapshot.querySelector("#palette-tags").replaceChildren();
    snapshot.querySelector("#palette-count").textContent = "";
    snapshot.querySelector("#favorites-count").textContent = "0";
    snapshot.querySelector("#show-all-palettes").setAttribute("aria-pressed", "true");
    snapshot.querySelector("#show-favorites").setAttribute("aria-pressed", "false");
    snapshot.querySelector("#favorites-storage-note").hidden = true;
    snapshot.querySelector("#no-palettes").hidden = true;
    snapshot.querySelector("#palette-search").setAttribute("value", "");
    snapshot.querySelector("#toggle-favorite span").textContent = "Favorite";
    for (const button of snapshot.querySelectorAll(".favorite-button")) {
      button.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-label", "Favorite");
      button.removeAttribute("title");
    }
    // Rebuild the derived contrast table rather than serializing a filtered
    // page or personal search. Reopened previews start with default filters.
    snapshot.querySelector("#view-contrast").innerHTML = initialContrastMarkup;
    // Keep the harmless settled dice face, but never an in-progress roll.
    snapshot.querySelector("#random-contrast .dice-icon").dataset.diceFace = activeDiceRoll?.view === "contrast"
      ? String(activeDiceRoll.initialFace) : $("random-contrast").querySelector(".dice-icon").dataset.diceFace;
    snapshot.querySelector("#view-experiment").innerHTML = initialExperimentMarkup;
    snapshot.querySelector("#experiment-tab-count").textContent = "";
    snapshot.querySelector("#experiment-tab-count").hidden = true;
    snapshot.querySelector("#copy-fallback").textContent = "";
    snapshot.querySelector("#copy-fallback").value = "";
    snapshot.querySelector("#comparison-status").textContent = "";
    snapshot.querySelector("#comparison-status").hidden = true;
    for (const slot of ["a", "b"]) snapshot.querySelector(`#comparison-${slot}-sample`).replaceChildren();
    for (const id of ["adapter-target", "adapter-swatches", "adapter-badges", "adapter-files"]) snapshot.querySelector("#" + id).replaceChildren();
    for (const id of ["adapter-selection", "adapter-compatibility", "adapter-file-count", "adapter-preview-name", "adapter-preview-size", "adapter-preview-code", "adapter-archive-name", "adapter-status"]) snapshot.querySelector("#" + id).textContent = "";
    snapshot.querySelector("#adapter-preview").hidden = true;
    return `<!doctype html>\n${snapshot.outerHTML}`;
  }

  document.querySelectorAll("[data-export]").forEach((button) => button.addEventListener("click", () => {
    const entry = selectedEntry();
    if (button.dataset.export === "html") download(standaloneDocument(), "zevarix-theme-preview.html", "text/html;charset=utf-8");
    else if (button.dataset.export === "css") download(selectedCss(), `${exportName()}.css`, "text/css;charset=utf-8");
    else if (button.dataset.export === "json") download(JSON.stringify({ version: entry.pack.version, collection: entry.collection.path, semantic: entry.pack.semantic, coloration: entry.palette }, null, 2) + "\n", `${exportName()}.json`, "application/json");
    else if (button.dataset.export === "dtcg") download(ThemeDesignTokens.serializeDesignTokens(entry.pack, { sourcePath: entry.collection.source, collectionPath: entry.collection.path, licenseText, paletteId: entry.palette.id }), `${exportName()}.tokens.json`, "application/design-tokens+json");
    else if (button.dataset.export === "adapter") openAdapterDialog(entry);
    else if (button.dataset.export === "collection") download(JSON.stringify(entry.pack, null, 2) + "\n", `${entry.collection.path.replaceAll("/", "-")}.json`, "application/json");
  }));
  $("copy-css").addEventListener("click", () => copyText(selectedCss(), "Palette CSS copied, including light and dark modes."));
  function copySelectionLink() {
    return copyText(`https://themes.zevarix.com/#${selectionParameters()}`, currentExperiment()?.overrides.length
      ? "Original palette link copied. Temporary overrides are not shared."
      : `Link copied with ${state.compareKey ? "both palettes" : "this palette"}, appearance and view.`);
  }
  $("copy-link").addEventListener("click", copySelectionLink);
  $("copy-comparison").addEventListener("click", copySelectionLink);
  document.addEventListener("click", (event) => {
    if (!$("export-menu").contains(event.target)) $("export-menu").open = false;
  });
  $("export-menu").addEventListener("keydown", (event) => {
    if (event.key === "Escape") { $("export-menu").open = false; $("export-menu").querySelector("summary").focus(); }
  });
  window.addEventListener("hashchange", () => {
    contrastVariant = "original";
    combinationCache = null;
    Object.assign(state, resolveSelection({ hash: location.hash, saved: state, palettes, defaultKey }));
    expandAncestors(state.key);
    renderTree(state.key);
    applyPalette(false);
    selectView(state.view, false);
    reportComparisonRecovery();
  });

  // Runtime content is rebuilt so downloaded snapshots remain reusable offline.
  $("palette-search").value = "";
  $("token-search").value = "";
  resetCombinationFilters();
  $("project-search").value = "";
  $("project-filter").value = "all";
  initializeComparison();
  initializeAdapterDialog();
  initializeSpecimen($("experiment-original-sample"), "experiment-original", "Original");
  initializeSpecimen($("experiment-edited-sample"), "experiment-edited", "Experiment");
  expandAncestors(state.key);
  renderTree(state.key);
  renderWorkspace();
  applyPalette();
  selectView(state.view);
  reportComparisonRecovery();
})();
