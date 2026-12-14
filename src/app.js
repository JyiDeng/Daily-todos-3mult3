(() => {
const { DailyRecordStore } = window.DailyStorage;
const { getTaskById, TASK_POOL } = window.DailyTasks;
const { DAILY_COMPLETE_TARGET, buildWeeklyStreak, calculateStreak, formatDateKey, getRecordDoneCount, getRecordTasks, hasRecordSelection, isRecordComplete } = window.DailyStreak;
const BINGO_LINES = [
  { id: "row-1", label: "第一行连线", indexes: [0, 1, 2] }, { id: "row-2", label: "第二行连线", indexes: [3, 4, 5] }, { id: "row-3", label: "第三行连线", indexes: [6, 7, 8] },
  { id: "col-1", label: "第一列连线", indexes: [0, 3, 6] }, { id: "col-2", label: "第二列连线", indexes: [1, 4, 7] }, { id: "col-3", label: "第三列连线", indexes: [2, 5, 8] },
  { id: "diag-1", label: "斜线连线", indexes: [0, 4, 8] }, { id: "diag-2", label: "斜线连线", indexes: [2, 4, 6] }
];
const store = new DailyRecordStore();
const state = { data: { version: 1, records: {} }, todayKey: formatDateKey(new Date()), message: "", musicStarted: false, activeCelebration: null, celebrationQueue: [], editingPanels: new Set() };
const app = document.querySelector("#app");
const backgroundMusic = document.querySelector("#background-music");
const musicToggle = document.querySelector("#music-toggle");
let celebrationTimer = null;

async function start() { setupBackgroundMusic(); renderLoading(); state.data = await store.load(); ensureTodayRecord(); }
function setupBackgroundMusic() {
  if (!backgroundMusic || !musicToggle) return;
  const source = backgroundMusic.getAttribute("src");
  if (!source) return;
  musicToggle.hidden = false;
  backgroundMusic.volume = .38; playBackgroundMusic(); document.addEventListener("pointerdown", unlockBackgroundMusic);
  musicToggle.addEventListener("click", async () => backgroundMusic.paused ? playBackgroundMusic() : (backgroundMusic.pause(), updateMusicToggle()));
  backgroundMusic.addEventListener("play", updateMusicToggle); backgroundMusic.addEventListener("pause", updateMusicToggle); updateMusicToggle();
}
async function unlockBackgroundMusic(event) { if (!event.target.closest("#music-toggle") && !state.musicStarted) await playBackgroundMusic(); if (state.musicStarted) document.removeEventListener("pointerdown", unlockBackgroundMusic); }
async function playBackgroundMusic() { try { await backgroundMusic?.play(); state.musicStarted = true; } catch { state.musicStarted = false; } updateMusicToggle(); }
function updateMusicToggle() { if (!backgroundMusic || !musicToggle) return; const playing = !backgroundMusic.paused; musicToggle.classList.toggle("playing", playing); musicToggle.setAttribute("aria-label", playing ? "关闭音乐" : "开启音乐"); musicToggle.setAttribute("aria-pressed", String(playing)); }

function ensureTodayRecord() { if (state.data.records[state.todayKey]) { render(); return; } state.data.records[state.todayKey] = { date: state.todayKey, createdAt: new Date().toISOString(), panels: [] }; persist("先选出今天最适合的 9 个任务吧。"); }
function getPanels(record) { return Array.isArray(record?.panels) ? record.panels : (Array.isArray(record?.tasks) && record.tasks.length ? [{ tasks: record.tasks, legacy: true }] : []); }
function getPanel(record, panelIndex) { return getPanels(record)[panelIndex]; }
function panelComplete(panel) { return Boolean(panel?.tasks?.length) && panel.tasks.every((task) => task.done); }
function canOpenNextPanel(record) { const panels = getPanels(record); return Boolean(panels.length) && panels.every(Boolean) && panelComplete(panels[panels.length - 1]); }
async function persist(message = "") { state.message = message; render(); try { state.data = await store.save(state.data); state.message = message || "已自动保存。"; } catch (error) { state.message = `${message} 但 ${error.message}`; } render(); }
function getSelectedTaskIds(panelIndex) {
  const picker = app.querySelector(`[data-picker="${panelIndex}"]`);
  return [...(picker?.querySelectorAll("input[data-picker-input]:checked") ?? [])].map((input) => input.value);
}
function updatePickerState(panelIndex) {
  const count = getSelectedTaskIds(panelIndex).length;
  const counter = app.querySelector(`[data-selection-count="${panelIndex}"]`);
  const button = app.querySelector(`[data-confirm-selection="${panelIndex}"]`);
  if (counter) counter.textContent = count;
  if (button) {
    button.disabled = count !== 9;
    button.textContent = count === 9 ? button.dataset.readyLabel : `还差 ${9 - count} 项`;
  }
}

async function confirmSelection(panelIndex) {
  const selected = getSelectedTaskIds(panelIndex);
  if (selected.length !== 9) { state.message = `还需要选择 ${9 - selected.length} 项任务（共需 9 项）。`; render(); return; }
  const record = state.data.records[state.todayKey];
  if (!Array.isArray(record.panels)) { record.panels = getPanels(record).map((panel) => ({ tasks: panel.tasks })); delete record.tasks; }
  const hadPanel = Boolean(record.panels[panelIndex]?.tasks?.length);
  const currentTasks = record.panels[panelIndex]?.tasks ?? [];
  const currentById = new Map(currentTasks.map((task) => [task.id, task]));
  record.panels[panelIndex] = {
    selectedAt: record.panels[panelIndex]?.selectedAt ?? new Date().toISOString(),
    adjustedAt: new Date().toISOString(),
    tasks: selected.map((id) => {
      const previous = currentById.get(id);
      return previous ? { ...previous } : { id, done: false };
    })
  };
  state.editingPanels.delete(panelIndex);
  await persist(hadPanel ? "任务已调整，保留了仍在列表中的完成状态。" : panelIndex === 0 ? "今日第一轮任务已确定。" : `${formatRoundLabel(panelIndex)}已开启，继续冲刺！`);
}
async function toggleTask(panelIndex, taskIndex) {
  const record = state.data.records[state.todayKey]; const panel = getPanel(record, panelIndex); const task = panel?.tasks?.[taskIndex]; if (!task) return;
  const before = getCompletedBingoLines(panel); task.done = !task.done; task.updatedAt = new Date().toISOString();
  const newLines = task.done ? getNewBingoLines(before, getCompletedBingoLines(panel)) : [];
  if (!task.done) clearBingoCelebrations();
  await persist(task.done ? "完成状态已记录。" : "已取消完成。"); queueBingoCelebrations(newLines.map((line) => ({ ...line, panelIndex })));
}
function getCompletedBingoLines(panel) { return BINGO_LINES.filter((line) => line.indexes.every((index) => panel?.tasks?.[index]?.done)); }
function getNewBingoLines(before, after) { const ids = new Set(before.map((line) => line.id)); return after.filter((line) => !ids.has(line.id)); }
function clearBingoCelebrations() { state.activeCelebration = null; state.celebrationQueue = []; clearTimeout(celebrationTimer); }
function queueBingoCelebrations(lines) { if (!lines.length) return; state.celebrationQueue.push(...lines); if (!state.activeCelebration) showNextBingoCelebration(); }
function showNextBingoCelebration() { clearTimeout(celebrationTimer); const line = state.celebrationQueue.shift(); if (!line) { state.activeCelebration = null; render(); return; } state.activeCelebration = { ...line, key: `${line.id}-${Date.now()}` }; render(); celebrationTimer = setTimeout(showNextBingoCelebration, 1700); }
function getProgress(record) { const tasks = getRecordTasks(record); const done = getRecordDoneCount(record); return { done, total: tasks.length, percent: tasks.length ? Math.round(done / tasks.length * 100) : 0 }; }
function getStats() { const records = Object.values(state.data.records).filter(hasRecordSelection); const completedDays = records.filter(isRecordComplete).length; const totalDone = records.reduce((sum, record) => sum + getRecordDoneCount(record), 0); return { selectedDays: records.length, completedDays, totalDone, average: records.length ? totalDone / records.length : 0 }; }

function render() {
  const record = state.data.records[state.todayKey]; const panels = getPanels(record); const progress = getProgress(record); const streak = calculateStreak(state.data.records, state.todayKey); const week = buildWeeklyStreak(state.data.records, state.todayKey); const stats = getStats(); const complete = isRecordComplete(record);
  app.innerHTML = `<section class="topbar"><button class="back-button" type="button" aria-label="返回">↩</button><div><p class="eyebrow">Daily Quest</p><h1>每日任务</h1></div><button class="help-button" type="button" aria-label="帮助">?</button></section>
  <section class="game-frame"><div class="main-panel"><div class="paper-card"><div class="status-strip ${complete ? "complete" : ""}"><span>${!panels.length ? "先选择今天想完成的 9 个任务。" : complete ? `今日目标达成，已完成 ${progress.done} 项。` : `已完成 ${progress.done} 项，满 ${DAILY_COMPLETE_TARGET} 项算完成。`}</span><strong>${progress.done}/${progress.total || DAILY_COMPLETE_TARGET}</strong></div>
  ${!panels.length ? renderPicker(0, "选择今日的 9 个任务", "确定第一轮任务") : panels.map((panel, index) => panel ? state.editingPanels.has(index) ? renderPicker(index, `调整${formatRoundLabel(index)}任务`, "保存调整", panel) : renderPanel(panel, index) : renderPicker(index, `选择${formatRoundLabel(index)}的 9 个任务`, `确定${formatRoundLabel(index)}任务`)).join("")}${!state.editingPanels.size && canOpenNextPanel(record) ? renderNextUnlock(panels.length) : ""}
  <div class="mascot-row" aria-hidden="true"><div class="mascot"><div class="mascot-ear left"></div><div class="mascot-ear right"></div><div class="mascot-face"><span></span><span></span><b></b></div></div><div class="speech"><strong>${complete ? "今日目标达成！" : panels.length ? `还差 ${Math.max(0, DAILY_COMPLETE_TARGET - progress.done)} 个达成今日目标` : "先选 9 项任务"}</strong><span>${canOpenNextPanel(record) ? `${formatRoundLabel(panels.length - 1)}完成！可以开启${formatRoundLabel(panels.length)}，累计总完成数。` : "选择后会自动保存，完成三格即可触发连线动画。"}</span></div></div></div></div>
  <aside class="side-panel"><div class="streak-ribbon">每周连胜</div><div class="streak-grid">${week.map(renderWeekTile).join("")}</div><div class="treasure-card ${streak >= 7 ? "unlocked" : ""}"><div class="treasure-icon">🎁</div><div><p>连续完成</p><strong>${streak} 天</strong></div></div><div class="stat-card"><span>平均完成次数</span><strong>${stats.average.toFixed(1)}</strong><em>${stats.selectedDays} 个有选任务的日期</em></div><div class="stat-card compact"><span>总计完成天数</span><strong>${stats.completedDays} 天</strong></div><div class="stat-card compact"><span>总完成个数</span><strong>${stats.totalDone} 个</strong></div></aside></section>
  <section class="control-dock" aria-label="记录管理"><span class="save-mode">${store.getSaveModeLabel()}</span><label class="file-button">导入记录<input type="file" accept="application/json" data-action="import" /></label><button type="button" data-action="export">导出记录</button><button type="button" data-action="open-file">选择记录文件</button><button type="button" data-action="save-file">保存到文件</button></section>
  <section class="history-panel"><div class="history-heading"><h2>历史记录</h2><span>${stats.selectedDays} 天有选择</span></div><div class="history-list">${Object.values(state.data.records).sort((a,b) => b.date.localeCompare(a.date)).slice(0,8).map(renderHistoryItem).join("")}</div></section><div class="toast ${state.message ? "show" : ""}">${state.message}</div>`;
}
function renderPicker(panelIndex, title, buttonText, panel = null) { const selectedIds = new Set((panel?.tasks ?? []).map((task) => task.id)); const selectedCount = selectedIds.size; return `<form class="task-picker" data-action="selection-form" data-picker="${panelIndex}" data-panel-index="${panelIndex}"><div class="picker-heading"><div><h2>${title}</h2><p>按今天的情况选择，需选满 9 项后开始。</p></div><strong><span data-selection-count="${panelIndex}">${selectedCount}</span>/9</strong></div><details open><summary>展开任务清单</summary><div class="picker-options">${TASK_POOL.map((task) => `<label class="picker-option ${task.tone}"><input type="checkbox" value="${task.id}" data-picker-input="${panelIndex}" ${selectedIds.has(task.id) ? "checked" : ""} /><span>${task.icon}</span><b>${task.title}</b></label>`).join("")}</div></details><div class="picker-actions"><button class="confirm-selection" type="submit" data-confirm-selection="${panelIndex}" data-ready-label="${buttonText}" ${selectedCount === 9 ? "" : "disabled"}>${selectedCount === 9 ? buttonText : `还差 ${9 - selectedCount} 项`}</button>${panel ? `<button class="cancel-selection" type="button" data-action="cancel-selection" data-panel-index="${panelIndex}">取消</button>` : ""}</div></form>`; }
function renderPanel(panel, panelIndex) { const complete = panelComplete(panel); return `<section class="quest-panel ${complete ? "panel-complete" : ""}"><div class="panel-heading"><h2>${formatRoundLabel(panelIndex)}九宫格</h2><div class="panel-tools"><span>${panel.tasks.filter((task) => task.done).length}/9</span><button type="button" data-action="edit-selection" data-panel-index="${panelIndex}">调整任务</button></div></div><div class="task-grid" role="list" aria-label="${formatRoundLabel(panelIndex)}九宫格任务">${panel.tasks.map((task, taskIndex) => renderTaskCard(task, taskIndex, panelIndex)).join("")}${renderBingoLineCelebration(panelIndex)}</div></section>`; }
function renderNextUnlock(nextPanelIndex) { return `<section class="second-unlock"><div><span>🔓</span><h2>${formatRoundLabel(nextPanelIndex - 1)}完成！</h2><p>开启${formatRoundLabel(nextPanelIndex)}，再选择 9 个想做的任务。</p></div><button type="button" data-action="open-next" data-panel-index="${nextPanelIndex}">开启${formatRoundLabel(nextPanelIndex)}</button></section>`; }
function formatRoundLabel(panelIndex) { const labels = ["第一轮", "第二轮", "第三轮", "第四轮", "第五轮", "第六轮", "第七轮", "第八轮", "第九轮", "第十轮"]; return labels[panelIndex] ?? `第 ${panelIndex + 1} 轮`; }
function renderTaskCard(taskState, taskIndex, panelIndex) { const task = getTaskById(taskState.id) ?? TASK_POOL[0]; const celebrating = state.activeCelebration?.panelIndex === panelIndex && state.activeCelebration.indexes.includes(taskIndex); return `<button class="task-card ${task.tone} ${taskState.done ? "done" : ""} ${celebrating ? "celebrating" : ""}" type="button" data-action="toggle-task" data-panel-index="${panelIndex}" data-task-index="${taskIndex}" role="listitem" aria-pressed="${taskState.done}"><span class="task-icon">${task.icon}</span><span class="task-title">${task.title}</span><span class="task-check">${taskState.done ? "✓" : "+"}</span></button>`; }
function renderBingoLineCelebration(panelIndex) { if (!state.activeCelebration || state.activeCelebration.panelIndex !== panelIndex) return ""; return `<div class="bingo-celebration ${state.activeCelebration.id}" aria-hidden="true"><div class="bingo-line"></div><div class="bingo-firework one"><span></span><span></span><span></span><span></span></div><div class="bingo-firework two"><span></span><span></span><span></span><span></span></div><div class="bingo-badge">${state.activeCelebration.label}!</div></div>`; }
function renderWeekTile(tile) { return `<div class="week-tile ${tile.complete ? "complete" : ""} ${tile.isToday ? "today" : ""}"><span>第 ${tile.day} 天</span><strong>${tile.complete ? "✓" : tile.isToday ? "今日" : "待解锁"}</strong></div>`; }
function renderHistoryItem(record) { const progress = getProgress(record); return `<article class="history-item"><span>${record.date}</span><strong>${progress.done}/${progress.total}</strong><em>${isRecordComplete(record) ? "已完成" : hasRecordSelection(record) ? "进行中" : "未选择"}</em></article>`; }
function renderLoading() { app.innerHTML = `<section class="topbar"><div><p class="eyebrow">Daily Quest</p><h1>每日任务</h1></div></section><section class="game-frame"><div class="main-panel"><div class="paper-card loading-card">正在读取今日任务...</div></div></section>`; }

app.addEventListener("click", async (event) => {
  const action = event.target.closest("[data-action]");
  if (!action) return;

  if (action.dataset.action === "toggle-task") {
    await toggleTask(Number(action.dataset.panelIndex), Number(action.dataset.taskIndex));
    return;
  }

  if (action.dataset.action === "edit-selection") {
    state.editingPanels.add(Number(action.dataset.panelIndex));
    clearBingoCelebrations();
    render();
    return;
  }

  if (action.dataset.action === "cancel-selection") {
    state.editingPanels.delete(Number(action.dataset.panelIndex));
    render();
    return;
  }

  if (action.dataset.action === "open-next") {
    const record = state.data.records[state.todayKey];
    if (!Array.isArray(record.panels)) {
      record.panels = getPanels(record).map((panel) => ({ tasks: panel.tasks }));
      delete record.tasks;
    }
    record.panels.push(null);
    await persist(`${formatRoundLabel(record.panels.length - 1)}待选择。`);
    return;
  }

  if (action.dataset.action === "export") {
    store.exportToDownload(state.data);
    await persist("记录已导出。");
    return;
  }

  if (action.dataset.action === "open-file") {
    try {
      state.data = await store.openWritableFile();
      state.editingPanels.clear();
      ensureTodayRecord();
      await persist("记录文件已读取。");
    } catch (error) {
      await persist(error.message);
    }
    return;
  }

  if (action.dataset.action === "save-file") {
    try {
      await store.writeSelectedFile(state.data);
      await persist("已保存到选择的记录文件。");
    } catch (error) {
      await persist(error.message);
    }
  }
});
app.addEventListener("submit", async (event) => { const form = event.target.closest('[data-action="selection-form"]'); if (!form) return; event.preventDefault(); await confirmSelection(Number(form.dataset.panelIndex)); });
app.addEventListener("change", async (event) => { const input = event.target.closest("input[data-picker-input]"); if (input) { const index = input.dataset.pickerInput; if (getSelectedTaskIds(index).length > 9) { input.checked = false; state.message = "每轮最多选择 9 项。"; } updatePickerState(index); return; } const file = event.target.closest('input[data-action="import"]'); if (!file?.files?.length) return; try { state.data = await store.importFromFile(file.files[0]); state.editingPanels.clear(); ensureTodayRecord(); await persist("记录已导入。"); } catch { await persist("导入失败，请确认是有效的 JSON 记录。"); } finally { file.value = ""; } });
start();
})();
