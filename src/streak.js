(() => {
const DAY_MS = 24 * 60 * 60 * 1000;
const DAILY_COMPLETE_TARGET = 9;

function getRecordTasks(record) {
  if (Array.isArray(record?.panels)) {
    return record.panels.flatMap((panel) => Array.isArray(panel?.tasks) ? panel.tasks : []);
  }
  return Array.isArray(record?.tasks) ? record.tasks : [];
}

function hasRecordSelection(record) {
  return getRecordTasks(record).length > 0;
}

function isRecordComplete(record) {
  const tasks = getRecordTasks(record);
  return tasks.length > 0 && getRecordDoneCount(record) >= DAILY_COMPLETE_TARGET;
}

function getRecordDoneCount(record) {
  return getRecordTasks(record).filter((task) => task.done).length;
}

function calculateStreak(records, todayKey) {
  let streak = 0;
  let cursor = parseDateKey(todayKey);
  while (isRecordComplete(records[formatDateKey(cursor)])) {
    streak += 1;
    cursor = new Date(cursor.getTime() - DAY_MS);
  }
  return streak;
}

function buildWeeklyStreak(records, todayKey) {
  const today = parseDateKey(todayKey);
  const streak = calculateStreak(records, todayKey);
  const startDate = new Date(today.getTime() - Math.max(0, streak - 1) * DAY_MS);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(startDate.getTime() + index * DAY_MS);
    const key = formatDateKey(date);
    return { day: index + 1, dateKey: key, isToday: key === todayKey, complete: isRecordComplete(records[key]) };
  });
}

function formatDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

window.DailyStreak = { DAILY_COMPLETE_TARGET, getRecordTasks, getRecordDoneCount, hasRecordSelection, isRecordComplete, calculateStreak, buildWeeklyStreak, formatDateKey, parseDateKey };
})();
