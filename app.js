function initializeFreeDosStudio() {
  "use strict";

  const STORAGE_KEY = "freedos-studio-files-v1";
  const COMMAND_HISTORY_KEY = "freedos-studio-command-history-v1";
  const RECENT_DOS_APPS_KEY = "freedos-studio-recent-dos-apps-v1";
  const MOUSE_SETTING_KEY = "freedos-studio-mouse-enabled-v1";
  const AUTO_SAVE_DELAY_MS = 300;
  const DEFAULT_FILES = {
    "START.BAT": "@ECHO OFF\r\nREM Welcome to FreeDOS Studio!\r\nECHO Hello, DOS world!\r\nECHO.\r\nECHO Your batch file is running in the browser.\r\nECHO Type HELP in the prompt to see what you can do.\r\n",
    "README.TXT": "Welcome to FreeDOS Studio!\r\n\r\nEdit START.BAT and click Run batch.\r\nYour files live in this browser's local storage.\r\nType HELP in the command prompt for supported commands.\r\n"
  };
  const BOOT_IMAGES = {
    msdos: { file: "MS-DOS.img", drive: "fda", name: "MS-DOS", memorySize: 16 * 1024 * 1024 },
    kolibri: { file: "KolibriOS.img", drive: "fda", name: "KolibriOS", memorySize: 32 * 1024 * 1024 },
    tinycore: { file: "Core-16.2.iso", drive: "cdrom", name: "Tiny Core Linux", memorySize: 128 * 1024 * 1024 },
    windows95: { name: "Windows 95", memorySize: 128 * 1024 * 1024 }
  };
  const MAX_BATCH_STEPS = 1000;

  const editor = document.querySelector("#editor");
  const workspace = document.querySelector(".workspace");
  const explorerToggle = document.querySelector("#toggle-explorer");
  const windowTitle = document.querySelector("#window-title");
  const fileList = document.querySelector("#file-list");
  const output = document.querySelector("#terminal-output");
  const commandInput = document.querySelector("#command-input");
  const promptPath = document.querySelector("#prompt-path");
  const lineNumbers = document.querySelector("#line-numbers");
  const cursorPosition = document.querySelector("#cursor-position");
  const editorMode = document.querySelector("#editor-mode");
  const unsavedMarker = document.querySelector("#unsaved-marker");
  const saveState = document.querySelector("#save-state");
  const saveStateDot = document.querySelector(".editor-status i");
  const fileCount = document.querySelector("#file-count");
  const fileInput = document.querySelector("#import-file-input");
  const batchFolderInput = document.createElement("input");
  batchFolderInput.type = "file";
  batchFolderInput.multiple = true;
  batchFolderInput.webkitdirectory = true;
  batchFolderInput.setAttribute("webkitdirectory", "");
  batchFolderInput.setAttribute("directory", "");
  batchFolderInput.hidden = true;
  const batchFolderImportButton = document.createElement("button");
  batchFolderImportButton.type = "button";
  batchFolderImportButton.className = document.querySelector("#import-file").className;
  batchFolderImportButton.textContent = "Import folder";
  const dosFileInput = document.querySelector("#dos-file-import");
  const dosFileList = document.querySelector("#dos-file-list");
  const dosFileStatus = document.querySelector("#dos-file-status");
  const dosFileImportButton = document.querySelector("#import-dos-files");
  const dosFolderInput = document.createElement("input");
  dosFolderInput.type = "file";
  dosFolderInput.multiple = true;
  dosFolderInput.webkitdirectory = true;
  dosFolderInput.setAttribute("webkitdirectory", "");
  dosFolderInput.setAttribute("directory", "");
  dosFolderInput.hidden = true;
  const dosFolderImportButton = document.createElement("button");
  dosFolderImportButton.type = "button";
  dosFolderImportButton.className = dosFileImportButton.className;
  dosFolderImportButton.textContent = "Import folder";
  const dosZipImportInput = document.createElement("input");
  dosZipImportInput.type = "file";
  dosZipImportInput.accept = ".zip,application/zip,application/x-zip-compressed";
  dosZipImportInput.hidden = true;
  const dosZipImportButton = document.createElement("button");
  dosZipImportButton.type = "button";
  dosZipImportButton.className = dosFileImportButton.className;
  dosZipImportButton.textContent = "Extract ZIP to D:";
  const dosFileRefreshButton = document.querySelector("#refresh-dos-files");
  const startEmulatorButton = document.querySelector("#start-emulator");
  const dosDialog = document.querySelector("#dos-dialog");
  const dosScreen = document.querySelector("#dos-screen");
  const dosStatus = document.querySelector("#dos-status");
  const dosNote = document.querySelector(".dos-note");
  const emulatorOptions = document.querySelector("#emulator-options");
  const emulatorOsInput = document.querySelector("#emulator-os");
  const emulatorImageName = document.querySelector("#emulator-image-name");
  const windows95MediaOptions = document.querySelector("#windows95-media-options");
  const windows95FloppyInput = document.querySelector("#windows95-floppies");
  const windows95FloppySummary = document.querySelector("#windows95-floppy-summary");
  const windows95FloppyControls = document.querySelector("#windows95-floppy-controls");
  const windows95ActiveFloppy = document.querySelector("#windows95-active-floppy");
  const tinyCoreMediaOptions = document.querySelector("#tinycore-media-options");
  const dosMouseInput = document.querySelector("#dos-mouse-enabled");
  const desktopWindow = document.querySelector("#studio-window");
  const startButton = document.querySelector("#start-button");
  const startMenu = document.querySelector("#start-menu");
  const taskbarStudio = document.querySelector("#taskbar-studio");
  const desktopClock = document.querySelector("#desktop-clock");
  const dosDesktopTools = document.querySelector("#dos-desktop-tools");
  const dosExplorerView = document.querySelector("#dos-explorer-view");
  const dosTerminalView = document.querySelector("#dos-terminal-view");
  const dosAppExplorer = document.querySelector("#dos-app-explorer");
  const dosAppFileList = document.querySelector("#dos-app-file-list");
  const dosRecentAppsSection = document.createElement("section");
  dosRecentAppsSection.className = "dos-recent-apps";
  dosRecentAppsSection.setAttribute("aria-label", "Recently launched DOS apps");
  dosRecentAppsSection.innerHTML = '<h3>Recent apps</h3><ul></ul>';
  dosAppFileList.insertAdjacentElement("afterend", dosRecentAppsSection);
  const dosRecentAppsList = dosRecentAppsSection.querySelector("ul");
  let recentDosApps = loadRecentDosApps();
  let dosMouseEnabled = true;
  try {
    const savedMouseSetting = localStorage.getItem(MOUSE_SETTING_KEY);
    if (savedMouseSetting !== null) dosMouseEnabled = savedMouseSetting === "true";
  } catch {}
  dosMouseInput.checked = dosMouseEnabled;
  const files = loadFiles();
  const directories = new Set(["C:\\"]);
  const variables = Object.create(null);
  const commandHistory = loadCommandHistory();
  let historyIndex = commandHistory.length;
  let currentFile = Object.keys(files)[0];
  let currentDirectory = "C:\\";
  let echoEnabled = true;
  let batchRunning = false;
  let autoSaveTimer = 0;

  function loadFiles() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && typeof saved === "object" && !Array.isArray(saved)) {
        const valid = Object.create(null);
        for (const [name, content] of Object.entries(saved)) {
          if (isValidFileName(name) && typeof content === "string") valid[name.toUpperCase()] = content;
        }
        if (Object.keys(valid).length) return valid;
      }
    } catch (error) {
      console.warn("Could not load saved DOS files:", error);
    }
    return { ...DEFAULT_FILES };
  }

  function loadCommandHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem(COMMAND_HISTORY_KEY));
      if (Array.isArray(saved)) return saved.filter(command => typeof command === "string").slice(-100);
    } catch (error) {
      console.warn("Could not load saved command history:", error);
    }
    return [];
  }

  function loadRecentDosApps() {
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_DOS_APPS_KEY));
      if (Array.isArray(saved)) {
        return [...new Set(saved.filter(path => typeof path === "string" &&
          /^(?:[A-Za-z0-9_-]{1,8}\/)*[A-Za-z0-9_-]{1,8}\.(?:BAT|CMD|COM|EXE)$/i.test(path)))].slice(0, 8);
      }
    } catch (error) {
      console.warn("Could not load recent DOS apps:", error);
    }
    return [];
  }

  function persistRecentDosApps() {
    try {
      localStorage.setItem(RECENT_DOS_APPS_KEY, JSON.stringify(recentDosApps));
    } catch (error) {
      console.warn("Could not save recent DOS apps:", error);
    }
  }

  function persistCommandHistory() {
    try {
      localStorage.setItem(COMMAND_HISTORY_KEY, JSON.stringify(commandHistory.slice(-100)));
    } catch (error) {
      console.warn("Could not save command history:", error);
    }
  }

  function isValidFileName(name) {
    return /^[A-Z0-9_][A-Z0-9_.-]{0,30}$/i.test(name) && !/[. ]$/.test(name);
  }

  function persistFiles() {
    setSaveState("saving");
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
      setSaveState("saved");
      return true;
    } catch (error) {
      setSaveState("error", error.message);
      appendOutput(`Unable to save files in this browser: ${error.message}`, "error");
      return false;
    }
  }

  function setSaveState(state, detail = "") {
    const labels = { saving: "Saving...", saved: "Saved", error: "Save failed" };
    const icons = { saving: "⟳", saved: "✓", error: "!" };
    saveState.textContent = labels[state];
    saveState.dataset.state = state;
    saveState.setAttribute("role", "status");
    saveState.setAttribute("aria-live", "polite");
    saveState.title = detail;
    saveStateDot.textContent = icons[state];
    saveStateDot.dataset.state = state;
    saveStateDot.setAttribute("aria-hidden", "true");
  }

  function setEmulatorStatus(message) {
    const isSaving = /saving|saved/i.test(message);
    dosStatus.textContent = isSaving ? `${/saved/i.test(message) ? "✓" : "⟳"} ${message}` : message;
    dosStatus.setAttribute("aria-live", "polite");
  }

  function appendOutput(text, kind = "") {
    const line = document.createElement("div");
    line.className = `terminal-line ${kind}`.trim();
    line.textContent = text;
    output.append(line);
    output.scrollTop = output.scrollHeight;
  }

  function printPrompt(command) {
    const line = document.createElement("div");
    line.className = "terminal-line";
    const prompt = document.createElement("span");
    prompt.className = "line-prompt";
    prompt.textContent = `${currentDirectory}> `;
    line.append(prompt, document.createTextNode(command));
    output.append(line);
    output.scrollTop = output.scrollHeight;
  }

  function normalizePath(path) {
    let input = path.replaceAll("/", "\\").trim();
    let base;
    if (/^[A-Z]:\\/i.test(input)) {
      input = input.slice(3);
      base = [];
    } else {
      base = currentDirectory.slice(3).split("\\").filter(Boolean);
    }
    for (const part of input.split("\\")) {
      if (!part || part === ".") continue;
      if (part === "..") base.pop();
      else base.push(part);
    }
    return `C:\\${base.join("\\")}${base.length ? "\\" : ""}`;
  }

  function resolveFile(path) {
    const normalized = normalizePath(path);
    const name = normalized.slice(3).replace(/\\$/, "").toUpperCase();
    if (!name || name.includes("\\")) return null;
    return name;
  }

  function expandVariables(text, args = []) {
    return text.replace(/%%|%([^%]+)%|%(\d+|\*)/g, (match, key, positional) => {
      if (match === "%%") return "%";
      if (positional) {
        if (positional === "*") return args.join(" ");
        return args[Number(positional) - 1] ?? "";
      }
      if (/^\d+$/.test(key)) return args[Number(key) - 1] ?? "";
      return variables[key.toUpperCase()] ?? "";
    });
  }

  function tokenize(line) {
    const parts = [];
    const pattern = /"([^"]*)"|'([^']*)'|(\S+)/g;
    let match;
    while ((match = pattern.exec(line)) !== null) parts.push(match[1] ?? match[2] ?? match[3]);
    return parts;
  }

  function executeCommand(rawLine, args = []) {
    let line = expandVariables(rawLine.trim(), args);
    if (!line || /^REM(?:\s|$)/i.test(line) || line.startsWith(":")) return;
    if (line.startsWith("@")) line = line.slice(1).trim();
    if (/^ECHO\.$/i.test(line)) line = "ECHO .";
    if (echoEnabled && !/^ECHO(?:\s|$)/i.test(line)) appendOutput(`${currentDirectory}> ${line}`);
    const tokens = tokenize(line);
    const command = (tokens.shift() || "").toUpperCase();
    const rest = line.replace(/^\S+\s*/, "");

    switch (command) {
      case "ECHO": {
        if (/^OFF$/i.test(rest)) { echoEnabled = false; return; }
        if (/^ON$/i.test(rest)) { echoEnabled = true; return; }
        appendOutput(rest === "." ? "" : rest.replace(/^"|"$/g, ""));
        break;
      }
      case "CLS":
      case "CLEAR":
        output.replaceChildren();
        break;
      case "HELP":
        appendOutput("Supported: DIR, CD, ECHO, TYPE, COPY, DEL, REN, MD, RD, SET, IF EXIST, GOTO, CALL, CLS, VER, HELP, EXIT");
        appendOutput("Files are virtual and stay in this browser. Commands never access your computer.");
        break;
      case "VER":
        appendOutput("FreeDOS Studio DOS-compatible browser interpreter v1.0");
        break;
      case "DIR": {
        appendOutput(` Directory of ${currentDirectory}`);
        const prefix = currentDirectory.slice(3).toUpperCase();
        const entries = Object.keys(files).filter(name => {
          if (!prefix) return !name.includes("\\");
          return name.startsWith(prefix) && !name.slice(prefix.length).includes("\\");
        });
        if (!entries.length) appendOutput("File not found");
        for (const name of entries) appendOutput(`${String(files[name].length).padStart(8)}  ${name.split("\\").pop()}`);
        appendOutput(`${entries.length} file(s)`);
        break;
      }
      case "CD":
      case "CHDIR": {
        if (!tokens.length) { appendOutput(currentDirectory); break; }
        const target = normalizePath(tokens[0]);
        if (directories.has(target.toUpperCase())) {
          currentDirectory = target;
          promptPath.textContent = `${currentDirectory}>`;
        } else appendOutput("The system cannot find the path specified.", "error");
        break;
      }
      case "MD":
      case "MKDIR": {
        if (!tokens.length) { appendOutput("Required parameter missing.", "error"); break; }
        const target = normalizePath(tokens[0]);
        directories.add(target.toUpperCase());
        break;
      }
      case "RD":
      case "RMDIR": {
        if (!tokens.length) { appendOutput("Required parameter missing.", "error"); break; }
        const target = normalizePath(tokens[0]).toUpperCase();
        if (target === "C:\\") { appendOutput("Cannot remove the root directory.", "error"); break; }
        if ([...directories].some(dir => dir.startsWith(target) && dir !== target) ||
            Object.keys(files).some(name => name.startsWith(target.slice(3)))) {
          appendOutput("Directory is not empty.", "error");
        } else if (!directories.delete(target)) appendOutput("The system cannot find the path specified.", "error");
        break;
      }
      case "TYPE": {
        const name = tokens[0] && resolveFile(tokens[0]);
        if (name && Object.hasOwn(files, name)) appendOutput(files[name]);
        else appendOutput("File not found.", "error");
        break;
      }
      case "COPY": {
        if (tokens.length < 2) { appendOutput("Syntax: COPY source destination", "error"); break; }
        const source = resolveFile(tokens[0]);
        const destination = resolveFile(tokens[1]);
        if (!source || !destination || !Object.hasOwn(files, source)) appendOutput("File not found.", "error");
        else {
          files[destination] = files[source];
          persistFiles();
          renderFiles();
          appendOutput("        1 file(s) copied.");
        }
        break;
      }
      case "DEL":
      case "ERASE": {
        const name = tokens[0] && resolveFile(tokens[0]);
        if (!name || !Object.hasOwn(files, name)) appendOutput("File not found.", "error");
        else {
          delete files[name];
          persistFiles();
          if (currentFile === name) currentFile = Object.keys(files)[0] || "";
          renderFiles();
          showCurrentFile();
          appendOutput("        1 file(s) deleted.");
        }
        break;
      }
      case "REN":
      case "RENAME": {
        if (tokens.length < 2) { appendOutput("Syntax: REN oldname newname", "error"); break; }
        const oldName = resolveFile(tokens[0]);
        const newName = resolveFile(tokens[1]);
        if (!oldName || !newName || !Object.hasOwn(files, oldName)) appendOutput("File not found.", "error");
        else if (Object.hasOwn(files, newName)) appendOutput("A file with that name already exists.", "error");
        else {
          files[newName] = files[oldName];
          delete files[oldName];
          if (currentFile === oldName) currentFile = newName;
          persistFiles();
          renderFiles();
          showCurrentFile();
        }
        break;
      }
      case "SET": {
        const assignment = rest.match(/^([^=]+)=(.*)$/);
        if (assignment) variables[assignment[1].trim().toUpperCase()] = assignment[2];
        else for (const [key, value] of Object.entries(variables)) appendOutput(`${key}=${value}`);
        break;
      }
      case "IF": {
        const match = rest.match(/^(NOT\s+)?EXIST\s+("[^"]+"|\S+)\s+(.+)$/i);
        if (!match) { appendOutput("Syntax: IF [NOT] EXIST filename command", "error"); break; }
        const operand = match[2].replace(/^"|"$/g, "");
        const exists = Boolean(resolveFile(operand) && Object.hasOwn(files, resolveFile(operand)));
        if (exists !== Boolean(match[1])) executeCommand(match[3], args);
        break;
      }
      case "GOTO":
      case "CALL":
        return { control: command, target: tokens[0] || "" };
      case "PAUSE":
        appendOutput("Press any key to continue . . .");
        break;
      case "EXIT":
        return { control: "EXIT" };
      case "DATE":
      case "TIME":
        appendOutput("This command is not available in the browser interpreter.", "error");
        break;
      default:
        appendOutput(`'${command}' is not recognized as an internal or external command.`, "error");
    }
  }

  async function runBatch(source, args = []) {
    if (batchRunning) return;
    batchRunning = true;
    echoEnabled = true;
    try {
      await runNestedBatch(source, args, 0);
    } finally {
      batchRunning = false;
    }
  }

  async function runNestedBatch(source, args, depth) {
    if (depth >= 8) { appendOutput("CALL nesting limit reached.", "error"); return; }
    const lines = source.replace(/\r\n?/g, "\n").split("\n");
    const labels = new Map();
    lines.forEach((line, index) => {
      const label = line.trim().match(/^:([^\s]+)/);
      if (label) labels.set(label[1].toUpperCase(), index);
    });
    let steps = 0;
    let i = 0;
    for (; i < lines.length && steps < MAX_BATCH_STEPS; i++, steps++) {
      const line = lines[i].trim();
      if (!line || line.startsWith(":")) continue;
      const result = executeCommand(line, args);
      if (result?.control === "EXIT") return "EXIT";
      if (result?.control === "GOTO") {
        if (result.target.toUpperCase() === "EOF") break;
        const labelIndex = labels.get(result.target.replace(/^:/, "").toUpperCase());
        if (labelIndex === undefined) { appendOutput(`Label not found: ${result.target}`, "error"); break; }
        i = labelIndex;
      } else if (result?.control === "CALL") {
        const callTokens = tokenize(line.replace(/^@?CALL\s+/i, ""));
        const calledFile = resolveFile(result.target);
        if (calledFile && Object.hasOwn(files, calledFile)) {
          const nestedResult = await runNestedBatch(files[calledFile], callTokens.slice(1), depth + 1);
          if (nestedResult === "EXIT") return "EXIT";
        } else appendOutput(`Cannot find batch file: ${result.target}`, "error");
      }
      if (steps % 100 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    }
    if (steps >= MAX_BATCH_STEPS && i < lines.length) appendOutput("Batch stopped after the 1,000-command safety limit.", "error");
    return;
  }

  function renderFiles() {
    fileList.replaceChildren();
    const names = Object.keys(files).sort((a, b) => a.localeCompare(b));
    for (const name of names) {
      const row = document.createElement("div");
      row.className = `file-row${name === currentFile ? " selected" : ""}`;
      row.setAttribute("role", "button");
      row.tabIndex = 0;
      row.addEventListener("click", () => selectFile(name));
      row.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectFile(name);
        }
      });
      const icon = document.createElement("span");
      icon.className = "row-file-icon";
      icon.textContent = name.endsWith(".BAT") ? "▤" : "▧";
      const label = document.createElement("span");
      label.textContent = name;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "delete-file";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Delete ${name}`);
      remove.addEventListener("click", event => {
        event.stopPropagation();
        if (!window.confirm(`Delete ${name}?`)) return;
        delete files[name];
        if (currentFile === name) currentFile = Object.keys(files)[0] || "";
        persistFiles();
        renderFiles();
        showCurrentFile();
      });
      row.append(icon, label, remove);
      fileList.append(row);
    }
    fileCount.textContent = `${names.length} FILE${names.length === 1 ? "" : "S"}`;
  }

  function showCurrentFile() {
    editor.value = currentFile ? files[currentFile] : "";
    document.querySelector("#tab-name").textContent = currentFile || "NO FILE";
    document.querySelector("#file-path").textContent = currentFile ? `C:\\${currentFile}` : "C:\\";
    windowTitle.textContent = `${currentFile || "No file"} — FreeDOS Studio`;
    editorMode.textContent = currentFile && /\.(BAT|CMD)$/i.test(currentFile) ? "DOS BATCH" : "PLAIN TEXT";
    unsavedMarker.hidden = true;
    updateEditorMeta();
  }

  function selectFile(name) {
    saveCurrentFile();
    currentFile = name;
    showCurrentFile();
    renderFiles();
  }

  function saveCurrentFile() {
    if (!currentFile) return;
    window.clearTimeout(autoSaveTimer);
    autoSaveTimer = 0;
    files[currentFile] = editor.value;
    unsavedMarker.hidden = persistFiles();
    renderFiles();
  }

  function scheduleCurrentFileSave() {
    if (!currentFile) return;
    unsavedMarker.hidden = false;
    setSaveState("saving");
    window.clearTimeout(autoSaveTimer);
    autoSaveTimer = window.setTimeout(() => {
      autoSaveTimer = 0;
      files[currentFile] = editor.value;
      unsavedMarker.hidden = persistFiles();
      renderFiles();
    }, AUTO_SAVE_DELAY_MS);
  }

  function setDosFileStatus(message, failed = false) {
    const isSaving = /saving|saved|delet(ed|ing)|loaded/i.test(message);
    const icon = isSaving ? (/saving|deleting/i.test(message) ? "⟳ " : "✓ ") : "";
    dosFileStatus.textContent = `${icon}${message}`;
    dosFileStatus.setAttribute("aria-live", "polite");
    dosFileStatus.classList.toggle("error", failed);
  }

  function renderDosFiles(filesOnDisk) {
    dosFileList.replaceChildren();
    if (!filesOnDisk.length) {
      const empty = document.createElement("li");
      empty.textContent = "No files in D:\\";
      dosFileList.append(empty);
      return;
    }

    for (const file of filesOnDisk) {
      const row = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = `${file.name} (${formatBytes(file.size)})`;
      const exportButton = document.createElement("button");
      exportButton.type = "button";
      exportButton.textContent = "Export";
      exportButton.setAttribute("aria-label", `Export ${file.name} from D:`);
      exportButton.addEventListener("click", () => exportDosFile(file.name));
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "Delete";
      deleteButton.setAttribute("aria-label", `Delete ${file.name} from D:`);
      deleteButton.addEventListener("click", () => deleteDosFile(file.name));
      row.append(name, exportButton, deleteButton);
      dosFileList.append(row);
    }
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  async function refreshDosFiles() {
    dosFileRefreshButton.disabled = true;
    setDosFileStatus("Loading D: files...");
    try {
      const filesOnDisk = await window.FreeDosRunner.listSharedDiskFiles(setDosFileStatus);
      renderDosFiles(filesOnDisk);
      const diskInfo = await window.FreeDosRunner.getSharedDiskInfo(setDosFileStatus);
      setDosFileStatus(`Loaded ${filesOnDisk.length} file(s) from D:. ${formatBytes(diskInfo.freeBytes)} free of ${formatBytes(diskInfo.totalBytes)}.`);
    } catch (error) {
      dosFileList.replaceChildren();
      setDosFileStatus(error.message, true);
    } finally {
      dosFileRefreshButton.disabled = false;
    }
  }

  async function exportDosFile(name) {
    setDosFileStatus(`Loading ${name} from D:...`);
    try {
      const file = await window.FreeDosRunner.readSharedDiskFile(name, setDosFileStatus);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([file.bytes], { type: "application/octet-stream" }));
      link.download = file.name;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 0);
      setDosFileStatus(`Exported ${name}.`);
    } catch (error) {
      setDosFileStatus(error.message, true);
    }
  }

  async function deleteDosFile(name) {
    if (!window.confirm(`Permanently delete ${name} from D:?`)) return;
    setDosFileStatus(`Deleting ${name} from D:...`);
    try {
      const filesOnDisk = await window.FreeDosRunner.deleteSharedDiskFile(name, setDosFileStatus);
      renderDosFiles(filesOnDisk);
      setDosFileStatus(`Deleted ${name} from D:.`);
    } catch (error) {
      setDosFileStatus(error.message, true);
    }
  }

  async function saveFilesToDos(filesToImport) {
    const totalBytes = filesToImport.reduce((total, file) => total + file.data.byteLength, 0);
    if (!filesToImport.length) {
      setDosFileStatus("The ZIP archive does not contain any files.", true);
      return;
    }
    if (totalBytes > 64 * 1024 * 1024) {
      setDosFileStatus("Choose files totaling 64 MB or less per import.", true);
      return;
    }

    dosFileImportButton.disabled = true;
    dosFolderImportButton.disabled = true;
    dosZipImportButton.disabled = true;
    dosFileInput.disabled = true;
    dosFolderInput.disabled = true;
    dosZipImportInput.disabled = true;
    startEmulatorButton.disabled = true;
    try {
      let result = await window.FreeDosRunner.importSharedDiskFiles(
        filesToImport, false, setDosFileStatus
      );
      if (result.conflicts?.length) {
        const names = result.conflicts.slice(0, 10).join(", ");
        const more = result.conflicts.length > 10 ? ` and ${result.conflicts.length - 10} more` : "";
        if (!window.confirm(`Replace existing file(s) on D:? ${names}${more}`)) {
          setDosFileStatus("Import cancelled; existing files were not changed.");
          return;
        }
        result = await window.FreeDosRunner.importSharedDiskFiles(
          filesToImport, true, setDosFileStatus
        );
      }
      renderDosFiles(result.files);
      const renamed = result.imported.filter(file => file.sourceName.toUpperCase() !== file.name);
      const renameNote = renamed.length
        ? ` DOS names: ${renamed.map(file => `${file.sourceName} -> ${file.name}`).join(", ")}.`
        : "";
      const diskInfo = await window.FreeDosRunner.getSharedDiskInfo(setDosFileStatus);
      setDosFileStatus(`Saved ${result.imported.length} file(s) to D:. ${formatBytes(diskInfo.freeBytes)} free.${renameNote}`);
    } catch (error) {
      setDosFileStatus(error.message, true);
    } finally {
      dosFileImportButton.disabled = false;
      dosFolderImportButton.disabled = false;
      dosZipImportButton.disabled = false;
      dosFileInput.disabled = false;
      dosFolderInput.disabled = false;
      dosZipImportInput.disabled = false;
      startEmulatorButton.disabled = false;
    }
  }

  async function importDosFiles(input = dosFileInput) {
    const selectedFiles = [...input.files];
    if (!selectedFiles.length) {
      setDosFileStatus("Choose one or more files to import.", true);
      return;
    }
    try {
      setDosFileStatus("Reading selected files...");
      const filesToImport = await Promise.all(selectedFiles.map(async file => ({
        name: file.name,
        data: await file.arrayBuffer()
      })));
      await saveFilesToDos(filesToImport);
    } catch (error) {
      setDosFileStatus(error.message, true);
    } finally {
      input.value = "";
    }
  }

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  async function extractZipFiles(file) {
    if (file.size > 64 * 1024 * 1024) throw new Error("Choose a ZIP file no larger than 64 MB.");
    const buffer = await file.arrayBuffer();
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    const decoder = new TextDecoder("utf-8", { fatal: true });
    const minimumEocd = Math.max(0, buffer.byteLength - 65_557);
    let eocd = -1;
    for (let offset = buffer.byteLength - 22; offset >= minimumEocd; offset--) {
      if (view.getUint32(offset, true) === 0x06054b50) { eocd = offset; break; }
    }
    if (eocd < 0) throw new Error("This is not a valid ZIP archive.");
    if (view.getUint16(eocd + 4, true) !== 0 || view.getUint16(eocd + 6, true) !== 0) {
      throw new Error("Multi-disk ZIP archives are not supported.");
    }
    const entryCount = view.getUint16(eocd + 10, true);
    const centralSize = view.getUint32(eocd + 12, true);
    const centralOffset = view.getUint32(eocd + 16, true);
    if (entryCount === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) {
      throw new Error("ZIP64 archives are not supported yet.");
    }
    if (entryCount > 2048 || centralOffset + centralSize > eocd) {
      throw new Error("The ZIP archive has an invalid or unsupported directory.");
    }

    const filesToImport = [];
    const namesSeen = new Set();
    let totalUncompressed = 0;
    let offset = centralOffset;
    for (let index = 0; index < entryCount; index++) {
      if (offset + 46 > buffer.byteLength || view.getUint32(offset, true) !== 0x02014b50) {
        throw new Error("The ZIP archive contains an invalid directory entry.");
      }
      const flags = view.getUint16(offset + 8, true);
      const method = view.getUint16(offset + 10, true);
      const expectedCrc = view.getUint32(offset + 16, true);
      const compressedSize = view.getUint32(offset + 20, true);
      const uncompressedSize = view.getUint32(offset + 24, true);
      const nameLength = view.getUint16(offset + 28, true);
      const extraLength = view.getUint16(offset + 30, true);
      const commentLength = view.getUint16(offset + 32, true);
      const localOffset = view.getUint32(offset + 42, true);
      const entryEnd = offset + 46 + nameLength + extraLength + commentLength;
      if (entryEnd > buffer.byteLength || compressedSize === 0xffffffff ||
          uncompressedSize === 0xffffffff || localOffset === 0xffffffff) {
        throw new Error("The ZIP archive contains an unsupported ZIP64 or truncated entry.");
      }
      let entryName;
      try {
        const nameBytes = bytes.subarray(offset + 46, offset + 46 + nameLength);
        entryName = flags & 0x0800 ? decoder.decode(nameBytes) : new TextDecoder("windows-1252").decode(nameBytes);
      } catch {
        throw new Error("A ZIP entry has an invalid filename.");
      }
      offset = entryEnd;
      const normalizedName = entryName.replaceAll("\\", "/");
      if (normalizedName.endsWith("/") || !normalizedName) continue;
      if (flags & 0x0041) throw new Error(`Encrypted ZIP entries are not supported: ${entryName}`);
      if (uncompressedSize > 64 * 1024 * 1024 || totalUncompressed + uncompressedSize > 64 * 1024 * 1024) {
        throw new Error("ZIP contents must total 64 MB or less.");
      }
      if (localOffset + 30 > buffer.byteLength || view.getUint32(localOffset, true) !== 0x04034b50) {
        throw new Error(`Invalid ZIP data for ${entryName}.`);
      }
      const dataOffset = localOffset + 30 + view.getUint16(localOffset + 26, true) +
        view.getUint16(localOffset + 28, true);
      if (dataOffset + compressedSize > buffer.byteLength) throw new Error(`Truncated ZIP data for ${entryName}.`);
      const compressed = bytes.slice(dataOffset, dataOffset + compressedSize);
      let extracted;
      if (method === 0) extracted = compressed;
      else if (method === 8) {
        if (typeof DecompressionStream !== "function") {
          throw new Error("This browser does not support ZIP deflate extraction.");
        }
        try {
          const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
          extracted = new Uint8Array(await new Response(stream).arrayBuffer());
        } catch {
          throw new Error(`Could not decompress ${entryName}; this browser may not support this ZIP compression format.`);
        }
      } else throw new Error(`Unsupported ZIP compression method (${method}) in ${entryName}.`);
      if (extracted.byteLength !== uncompressedSize || crc32(extracted) !== expectedCrc) {
        throw new Error(`The ZIP entry failed its integrity check: ${entryName}`);
      }
      const name = normalizedName.split("/").pop();
      const key = name.toUpperCase();
      if (namesSeen.has(key)) throw new Error(`Multiple ZIP entries have the same filename: ${name}`);
      namesSeen.add(key);
      totalUncompressed += extracted.byteLength;
      filesToImport.push({ name, data: extracted.buffer });
    }
    if (!filesToImport.length) throw new Error("The ZIP archive does not contain any files.");
    return filesToImport;
  }

  async function importDosZip(file) {
    dosZipImportButton.disabled = true;
    try {
      setDosFileStatus(`Extracting ${file.name}...`);
      const filesToImport = await extractZipFiles(file);
      await saveFilesToDos(filesToImport);
    } catch (error) {
      setDosFileStatus(error.message, true);
    } finally {
      dosZipImportInput.value = "";
      dosZipImportButton.disabled = false;
    }
  }

  function createFile() {
    const name = window.prompt("New file name (for example, HELLO.BAT):", "NEW.BAT");
    if (name === null) return;
    const normalized = name.trim().toUpperCase();
    if (!isValidFileName(normalized)) {
      window.alert("Use a simple filename with letters, numbers, dots, dashes, or underscores.");
      return;
    }
    if (Object.hasOwn(files, normalized)) {
      window.alert("A file with that name already exists.");
      return;
    }
    files[normalized] = "";
    persistFiles();
    currentFile = normalized;
    renderFiles();
    showCurrentFile();
    editor.focus();
  }

  async function importFile(file) {
    const name = file.name.trim().toUpperCase();
    if (!isValidFileName(name) || !/\.(BAT|CMD)$/i.test(name)) {
      window.alert("Choose a .BAT or .CMD file with a simple filename.");
      return;
    }
    if (file.size > 512 * 1024) {
      window.alert("Batch files must be smaller than 512 KB.");
      return;
    }
    if (Object.hasOwn(files, name) && !window.confirm(`Replace ${name}?`)) return;
    saveCurrentFile();
    files[name] = await file.text();
    currentFile = name;
    persistFiles();
    renderFiles();
    showCurrentFile();
  }

  async function runInFreeDos() {
    saveCurrentFile();
    if (!currentFile) {
      appendOutput("Create or import a batch file first.", "error");
      return;
    }
    if (!/\.BAT$/i.test(currentFile)) {
      appendOutput("FreeDOS runs .BAT files. Select or import a .BAT file first.", "error");
      return;
    }

    prepareEmulatorScreen("FREEDOS EMULATOR");
    dosStatus.textContent = "Loading the FreeDOS emulator. The first launch may take a moment.";
    dosDialog.showModal();
    try {
      const appFiles = await loadAppsDirectory();
      renderDosAppFiles(appFiles);
      dosDesktopTools.hidden = false;
      dosAppExplorer.hidden = true;
      dosExplorerView.setAttribute("aria-pressed", "false");
      dosTerminalView.setAttribute("aria-pressed", "true");
      await window.FreeDosRunner.run(files[currentFile], appFiles, dosScreen, setEmulatorStatus, dosMouseEnabled);
    } catch (error) {
      console.error("Could not start FreeDOS:", error);
      dosStatus.textContent = `Unable to start FreeDOS: ${error.message}`;
    }
  }

  function prepareEmulatorScreen(title) {
    document.querySelector("#dos-dialog-title").textContent = title;
    dosDialog.classList.toggle("linux-terminal-dialog", title.startsWith("TINY CORE"));
    emulatorOptions.hidden = true;
    dosScreen.hidden = false;
    dosDesktopTools.hidden = !title.startsWith("FREEDOS");
    dosStatus.hidden = false;
    dosNote.hidden = false;
    dosScreen.querySelector(".dos-text").textContent = "";
    dosScreen.querySelector("canvas").hidden = true;
    windows95FloppyControls.hidden = true;
  }

  function renderDosAppFiles(appFiles) {
    dosAppFileList.replaceChildren();
    const appPaths = new Set(appFiles.map(file => file.path));
    recentDosApps = recentDosApps.filter(path => appPaths.has(path)).slice(0, 8);
    persistRecentDosApps();
    renderRecentDosApps();
    for (const file of appFiles) {
      const item = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = file.path;
      item.append(name);

      const executable = /\.(?:BAT|CMD|COM|EXE)$/i.test(file.path) &&
        file.path.split("/").every(part => /^[A-Za-z0-9_-]{1,8}(?:\.[A-Za-z0-9]{1,3})?$/.test(part));
      if (executable) {
        const launch = document.createElement("button");
        launch.type = "button";
        launch.textContent = "Run";
        launch.addEventListener("click", () => launchDosApp(file.path));
        item.append(launch);
      }
      dosAppFileList.append(item);
    }
  }

  function renderRecentDosApps() {
    dosRecentAppsList.replaceChildren();
    dosRecentAppsSection.hidden = recentDosApps.length === 0;
    for (const path of recentDosApps) {
      const item = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = path;
      const launch = document.createElement("button");
      launch.type = "button";
      launch.textContent = "Run";
      launch.addEventListener("click", () => launchDosApp(path));
      item.append(label, launch);
      dosRecentAppsList.append(item);
    }
  }

  function launchDosApp(path) {
    try {
      window.FreeDosRunner.runDosApp(path);
      recentDosApps = [path, ...recentDosApps.filter(item => item !== path)].slice(0, 8);
      persistRecentDosApps();
      renderRecentDosApps();
      dosAppExplorer.hidden = true;
      dosExplorerView.setAttribute("aria-pressed", "false");
      dosTerminalView.setAttribute("aria-pressed", "true");
    } catch (error) {
      setEmulatorStatus(error.message);
    }
  }

  function openEmulatorSection() {
    document.querySelector("#dos-dialog-title").textContent = "EMULATOR SECTION";
    dosDialog.classList.remove("linux-terminal-dialog");
    dosScreen.classList.remove("linux-terminal");
    emulatorOptions.hidden = false;
    dosScreen.hidden = true;
    dosStatus.hidden = false;
    dosNote.hidden = false;
    updateEmulatorImageName();
    dosStatus.textContent = "Ready.";
    if (!dosDialog.open) dosDialog.showModal();
  }

  function closeStartMenu() {
    startMenu.hidden = true;
    startButton.setAttribute("aria-expanded", "false");
  }

  function restoreStudio() {
    desktopWindow.classList.remove("minimized");
    taskbarStudio.classList.add("active");
    closeStartMenu();
  }

  function openStudioExplorer() {
    restoreStudio();
    if (workspace.classList.contains("explorer-collapsed")) {
      workspace.classList.remove("explorer-collapsed");
      explorerToggle.classList.add("active");
      explorerToggle.setAttribute("aria-pressed", "true");
    }
  }

  function updateDesktopClock() {
    desktopClock.textContent = new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit"
    }).format(new Date());
  }

  function enableWindowDragging() {
    const titlebar = document.querySelector(".topbar");
    let drag = null;
    titlebar.addEventListener("pointerdown", event => {
      if (event.button !== 0 || event.target.closest("button, a")) return;
      if (desktopWindow.classList.contains("maximized")) return;
      const rect = desktopWindow.getBoundingClientRect();
      drag = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      titlebar.setPointerCapture(event.pointerId);
    });
    titlebar.addEventListener("pointermove", event => {
      if (!drag) return;
      const left = Math.max(0, Math.min(window.innerWidth - 180, event.clientX - drag.x));
      const top = Math.max(0, Math.min(window.innerHeight - 80, event.clientY - drag.y));
      desktopWindow.style.left = `${left}px`;
      desktopWindow.style.top = `${top}px`;
    });
    const stopDragging = () => { drag = null; };
    titlebar.addEventListener("pointerup", stopDragging);
    titlebar.addEventListener("pointercancel", stopDragging);
  }

  function updateEmulatorImageName() {
    const isWindows95 = emulatorOsInput.value === "windows95";
    const isTinyCore = emulatorOsInput.value === "tinycore";
    windows95MediaOptions.hidden = !isWindows95;
    tinyCoreMediaOptions.hidden = !isTinyCore;
    emulatorImageName.textContent = isWindows95
      ? "256 MiB persistent C: drive (this browser)"
      : isTinyCore
        ? "assets/Core-16.2.iso (bundled Linux terminal)"
        : `assets/${BOOT_IMAGES[emulatorOsInput.value].file}`;
  }

  async function loadSelectedWindows95Floppies() {
    const selectedFiles = [...windows95FloppyInput.files]
      .sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: "base" }));
    if (!selectedFiles.length) {
      throw new Error("Select the Windows 95 setup floppy .img files first.");
    }
    if (selectedFiles.length > 32) {
      throw new Error("Select no more than 32 Windows 95 setup floppy images.");
    }
    return Promise.all(selectedFiles.map(async file => ({
      name: file.name,
      buffer: await file.arrayBuffer()
    })));
  }

  function showWindows95FloppyControls(floppies) {
    windows95ActiveFloppy.replaceChildren();
    for (const [index, floppy] of floppies.entries()) {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = floppy.name;
      windows95ActiveFloppy.append(option);
    }
    windows95FloppyControls.hidden = false;
  }

  async function insertSelectedWindows95Floppy() {
    try {
      const floppyIndex = Number(windows95ActiveFloppy.value);
      await window.FreeDosRunner.insertWindows95Floppy(floppyIndex);
      dosStatus.textContent = `Inserted ${windows95ActiveFloppy.selectedOptions[0].textContent} in drive A:.`;
    } catch (error) {
      console.error("Could not insert the Windows 95 setup floppy:", error);
      dosStatus.textContent = `Unable to insert setup floppy: ${error.message}`;
    }
  }

  async function loadBootImage(imageFileName) {
    const response = await fetch(`./assets/${imageFileName}`);
    if (!response.ok) {
      throw new Error(`Could not load assets/${imageFileName}. Add the bootable image to the assets folder and try again.`);
    }
    const image = await response.arrayBuffer();
    if (!image.byteLength) throw new Error(`assets/${imageFileName} is empty.`);
    if (image.byteLength > 256 * 1024 * 1024) {
      throw new Error(`assets/${imageFileName} must be 256 MB or smaller.`);
    }
    return image;
  }

  async function loadAppsDirectory() {
    const rootUrl = new URL("./assets/apps/", document.baseURI);
    const manifestUrl = new URL("manifest.json", rootUrl);
    const files = [];
    const filePaths = new Set();
    let totalBytes = 0;

    const manifestResponse = await fetch(manifestUrl);
    if (!manifestResponse.ok) {
      throw new Error("Could not load assets/apps/manifest.json. Check that the app manifest exists.");
    }
    const appPaths = await manifestResponse.json();
    if (!Array.isArray(appPaths) || appPaths.some(path => typeof path !== "string")) {
      throw new Error("assets/apps/manifest.json must contain an array of file paths.");
    }
    if (appPaths.length > 2048) throw new Error("assets/apps contains more than 2,048 files.");

    for (const relativePath of appPaths) {
      const pathParts = relativePath.split("/");
      if (!relativePath || relativePath.includes("\\") ||
          pathParts.some(part => !part || part === "." || part === "..")) {
        throw new Error(`Invalid app path in assets/apps/manifest.json: ${relativePath}`);
      }
      if (filePaths.has(relativePath)) throw new Error(`Duplicate app path in assets/apps/manifest.json: ${relativePath}`);

      const itemUrl = new URL(pathParts.map(encodeURIComponent).join("/"), rootUrl);
      const fileResponse = await fetch(itemUrl);
      if (!fileResponse.ok) throw new Error(`Could not load assets/apps/${relativePath}.`);
      const data = await fileResponse.arrayBuffer();
      totalBytes += data.byteLength;
      if (totalBytes > 128 * 1024 * 1024) throw new Error("assets/apps exceeds the 128 MB limit.");
      files.push({ path: relativePath, data });
      filePaths.add(relativePath);
    }

    return files;
  }

  async function runInMsDos() {
    saveCurrentFile();
    if (!currentFile || !/\.BAT$/i.test(currentFile)) {
      appendOutput("MS-DOS runs .BAT files. Select or import a .BAT file first.", "error");
      return;
    }

    prepareEmulatorScreen("MS-DOS BATCH RUNNER");
    dosStatus.textContent = "Loading assets/MS-DOS.img...";
    if (!dosDialog.open) dosDialog.showModal();
    try {
      const appFiles = await loadAppsDirectory();
      const image = await loadBootImage(BOOT_IMAGES.msdos.file);
      if (image.byteLength < 160 * 1024 || image.byteLength > 2.88 * 1024 * 1024 || image.byteLength % 512 !== 0) {
        throw new Error("assets/MS-DOS.img must be a bootable floppy image between 160 KB and 2.88 MB.");
      }
      if (!dosDialog.open) return;
      await window.FreeDosRunner.runMsDos(files[currentFile], image, appFiles, dosScreen, setEmulatorStatus, dosMouseEnabled);
    } catch (error) {
      console.error("Could not start MS-DOS:", error);
      dosStatus.textContent = `Unable to start MS-DOS: ${error.message}`;
    }
  }

  async function startSelectedEmulator() {
    const bootImage = BOOT_IMAGES[emulatorOsInput.value];
    if (!bootImage) {
      dosStatus.textContent = "Choose a supported operating system.";
      return;
    }
    const { file, drive, name: osName, memorySize } = bootImage;
    const isWindows95 = emulatorOsInput.value === "windows95";
    const isTinyCore = emulatorOsInput.value === "tinycore";
    if (isWindows95 && !windows95FloppyInput.files.length) {
      dosStatus.textContent = "Select the Windows 95 setup floppy .img files first.";
      return;
    }
    prepareEmulatorScreen(`${osName.toUpperCase()} EMULATOR`);
    dosScreen.classList.toggle("linux-terminal", isTinyCore);
    dosStatus.textContent = isWindows95 ? "Loading Windows 95 setup media..."
      : isTinyCore ? "Starting Tiny Core Linux text console..." : `Loading assets/${file}...`;

    if (!isTinyCore && typeof dosScreen.requestFullscreen !== "function") {
      dosStatus.textContent = "Fullscreen is unavailable in this browser. The emulator was not started.";
      return;
    }
    if (!isTinyCore) {
      try {
        await dosScreen.requestFullscreen();
      } catch (error) {
        console.warn("Could not enter fullscreen mode:", error);
        dosStatus.textContent = `Could not enter fullscreen mode: ${error.message}`;
        return;
      }
    }

    try {
      const appFiles = isTinyCore ? [] : await loadAppsDirectory();
      if (!dosDialog.open) return;
      if (isWindows95) {
        const floppies = await loadSelectedWindows95Floppies();
        showWindows95FloppyControls(floppies);
        windows95FloppySummary.textContent = `${floppies.length} setup floppy image(s) selected.`;
        await window.FreeDosRunner.runWindows95(floppies, appFiles, dosScreen, setEmulatorStatus);
      } else {
        const image = await loadBootImage(file);
        if (!dosDialog.open) return;
        await window.FreeDosRunner.runImage(image, drive, appFiles, dosScreen, setEmulatorStatus, osName, memorySize, !isTinyCore, dosMouseEnabled);
      }
    } catch (error) {
      console.error(`Could not start ${osName}:`, error);
      if (document.fullscreenElement === dosScreen) {
        try {
          await document.exitFullscreen();
        } catch (fullscreenError) {
          console.warn("Could not exit fullscreen mode:", fullscreenError);
        }
      }
      dosScreen.hidden = true;
      emulatorOptions.hidden = false;
      windows95FloppyControls.hidden = true;
      dosStatus.textContent = `Unable to start ${osName}: ${error.message}`;
    }
  }

  async function closeFreeDos() {
    try {
      await window.FreeDosRunner.stop();
    } catch (error) {
      console.error("Could not save the virtual disk before closing:", error);
      dosStatus.textContent = `Unable to save the Windows 95 disk: ${error.message}`;
      return;
    }
    if (document.fullscreenElement && document.exitFullscreen) {
      try {
        await document.exitFullscreen();
      } catch (error) {
        console.warn("Could not exit fullscreen mode:", error);
      }
    }
    if (dosDialog.open) dosDialog.close();
  }

  function updateEditorMeta() {
    const start = editor.selectionStart;
    const before = editor.value.slice(0, start);
    const rows = before.split("\n");
    cursorPosition.textContent = `Ln ${rows.length}, Col ${rows[rows.length - 1].length + 1}`;
    lineNumbers.textContent = Array.from({ length: Math.max(editor.value.split("\n").length, 1) }, (_, index) => index + 1).join("\n");
    lineNumbers.scrollTop = editor.scrollTop;
  }

  function submitCommand(command) {
    const text = command.trim();
    if (!text) return;
    printPrompt(text);
    commandHistory.push(text);
    historyIndex = commandHistory.length;
    persistCommandHistory();
    executeCommand(text);
    renderFiles();
  }

  document.querySelector("#new-file").addEventListener("click", createFile);
  document.querySelector("#new-file-small").addEventListener("click", createFile);
  explorerToggle.addEventListener("click", () => {
    const isOpen = workspace.classList.toggle("explorer-collapsed") === false;
    explorerToggle.classList.toggle("active", isOpen);
    explorerToggle.setAttribute("aria-pressed", String(isOpen));
  });
  document.querySelector("#import-file").addEventListener("click", () => fileInput.click());
  document.querySelector("#import-file").insertAdjacentElement("afterend", batchFolderImportButton);
  batchFolderImportButton.insertAdjacentElement("afterend", batchFolderInput);
  batchFolderImportButton.addEventListener("click", () => batchFolderInput.click());
  batchFolderInput.addEventListener("change", async () => {
    const selectedFiles = [...batchFolderInput.files].filter(file => /\.(BAT|CMD)$/i.test(file.name));
    batchFolderInput.value = "";
    if (!selectedFiles.length) {
      window.alert("The selected folder does not contain any .BAT or .CMD files.");
      return;
    }
    try {
      for (const file of selectedFiles) await importFile(file);
    } catch (error) {
      console.error("Could not import batch files from folder:", error);
      window.alert(`Unable to import files from folder: ${error.message}`);
    }
  });
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    try {
      await importFile(file);
    } catch (error) {
      console.error("Could not import batch file:", error);
      window.alert(`Unable to import file: ${error.message}`);
    }
  });
  document.querySelector("#save-file").addEventListener("click", saveCurrentFile);
  document.querySelector("#run-file").addEventListener("click", async () => {
    saveCurrentFile();
    if (!currentFile) { appendOutput("Create or select a batch file first.", "error"); return; }
    if (!/\.(BAT|CMD)$/i.test(currentFile)) { appendOutput("Select a .BAT or .CMD file to run.", "error"); return; }
    printPrompt(`CALL ${currentFile}`);
    await runBatch(files[currentFile]);
    renderFiles();
  });
  document.querySelector("#run-freedos").addEventListener("click", runInFreeDos);
  document.querySelector("#run-msdos").addEventListener("click", () => {
    runInMsDos();
  });
  document.querySelector("#open-emulators").addEventListener("click", openEmulatorSection);
  startButton.addEventListener("click", () => {
    startMenu.hidden = !startMenu.hidden;
    startButton.setAttribute("aria-expanded", String(!startMenu.hidden));
  });
  document.addEventListener("pointerdown", event => {
    if (!startMenu.hidden && !startMenu.contains(event.target) && !startButton.contains(event.target)) closeStartMenu();
  });
  document.querySelector("#start-open-studio").addEventListener("click", restoreStudio);
  taskbarStudio.addEventListener("click", restoreStudio);
  document.querySelector("#minimize-studio").addEventListener("click", () => {
    desktopWindow.classList.add("minimized");
    taskbarStudio.classList.remove("active");
  });
  document.querySelector("#close-studio").addEventListener("click", () => {
    desktopWindow.classList.add("minimized");
    taskbarStudio.classList.remove("active");
  });
  document.querySelector("#maximize-studio").addEventListener("click", event => {
    const maximized = desktopWindow.classList.toggle("maximized");
    event.currentTarget.setAttribute("aria-pressed", String(maximized));
  });
  document.querySelector("#desktop-my-computer").addEventListener("click", openStudioExplorer);
  document.querySelector("#start-open-files").addEventListener("click", openStudioExplorer);
  document.querySelector("#desktop-freedos").addEventListener("click", () => {
    closeStartMenu();
    restoreStudio();
    runInFreeDos();
  });
  document.querySelector("#start-open-freedos").addEventListener("click", () => {
    closeStartMenu();
    restoreStudio();
    runInFreeDos();
  });
  document.querySelector("#desktop-emulators").addEventListener("click", () => {
    restoreStudio();
    openEmulatorSection();
  });
  document.querySelector("#start-open-settings").addEventListener("click", () => {
    closeStartMenu();
    restoreStudio();
    openEmulatorSection();
  });
  enableWindowDragging();
  updateDesktopClock();
  window.setInterval(updateDesktopClock, 15_000);
  dosMouseInput.addEventListener("change", () => {
    dosMouseEnabled = dosMouseInput.checked;
    try { localStorage.setItem(MOUSE_SETTING_KEY, String(dosMouseEnabled)); } catch {}
    window.FreeDosRunner.setMouseEnabled(dosMouseEnabled);
  });
  dosExplorerView.addEventListener("click", () => {
    dosAppExplorer.hidden = false;
    dosExplorerView.setAttribute("aria-pressed", "true");
    dosTerminalView.setAttribute("aria-pressed", "false");
  });
  dosTerminalView.addEventListener("click", () => {
    dosAppExplorer.hidden = true;
    dosExplorerView.setAttribute("aria-pressed", "false");
    dosTerminalView.setAttribute("aria-pressed", "true");
  });
  emulatorOsInput.addEventListener("change", updateEmulatorImageName);
  windows95FloppyInput.addEventListener("change", () => {
    windows95FloppySummary.textContent = windows95FloppyInput.files.length
      ? `${windows95FloppyInput.files.length} setup floppy image(s) selected.`
      : "No setup disks selected.";
  });
  document.querySelector("#insert-windows95-floppy").addEventListener("click", insertSelectedWindows95Floppy);
  updateEmulatorImageName();
  startEmulatorButton.addEventListener("click", startSelectedEmulator);
  dosFileImportButton.addEventListener("click", () => importDosFiles());
  dosFileImportButton.insertAdjacentElement("afterend", dosFolderImportButton);
  dosFolderImportButton.insertAdjacentElement("afterend", dosFolderInput);
  dosFolderImportButton.insertAdjacentElement("afterend", dosZipImportButton);
  dosZipImportButton.insertAdjacentElement("afterend", dosZipImportInput);
  dosFolderImportButton.addEventListener("click", () => dosFolderInput.click());
  dosFolderInput.addEventListener("change", () => importDosFiles(dosFolderInput));
  dosZipImportButton.addEventListener("click", () => dosZipImportInput.click());
  dosZipImportInput.addEventListener("change", () => {
    const file = dosZipImportInput.files[0];
    if (file) importDosZip(file);
  });
  dosFileRefreshButton.addEventListener("click", refreshDosFiles);
  document.querySelector("#close-dos").addEventListener("click", closeFreeDos);
  dosDialog.addEventListener("cancel", event => {
    event.preventDefault();
    closeFreeDos();
  });
  dosDialog.addEventListener("close", () => window.FreeDosRunner.stop());
  document.querySelector("#download-file").addEventListener("click", () => {
    if (!currentFile) { appendOutput("Create or select a file to export.", "error"); return; }
    saveCurrentFile();
    const blob = new Blob([editor.value], { type: "text/plain;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = currentFile;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 0);
  });
  document.querySelector("#clear-terminal").addEventListener("click", () => output.replaceChildren());
  document.querySelector("#command-form").addEventListener("submit", event => {
    event.preventDefault();
    submitCommand(commandInput.value);
    commandInput.value = "";
  });
  editor.addEventListener("input", () => {
    updateEditorMeta();
    scheduleCurrentFileSave();
  });
  window.addEventListener("pagehide", saveCurrentFile);
  editor.addEventListener("click", updateEditorMeta);
  editor.addEventListener("keyup", updateEditorMeta);
  editor.addEventListener("scroll", () => { lineNumbers.scrollTop = editor.scrollTop; });
  editor.addEventListener("keydown", event => {
    if (event.key === "Tab") {
      event.preventDefault();
      const start = editor.selectionStart;
      const end = editor.selectionEnd;
      editor.setRangeText("    ", start, end, "end");
      editor.dispatchEvent(new Event("input"));
    }
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) document.querySelector("#run-file").click();
  });
  commandInput.addEventListener("keydown", event => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (historyIndex > 0) commandInput.value = commandHistory[--historyIndex];
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (historyIndex < commandHistory.length - 1) commandInput.value = commandHistory[++historyIndex];
      else { historyIndex = commandHistory.length; commandInput.value = ""; }
    }
  });

  renderFiles();
  showCurrentFile();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeFreeDosStudio, { once: true });
} else {
  initializeFreeDosStudio();
}
