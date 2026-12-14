(() => {
const TASK_POOL = [
  { id: "water", title: "喝一杯水", icon: "💧", tone: "blue" },
  { id: "bed", title: "整理床铺", icon: "🛏️", tone: "purple" },
  { id: "plan", title: "写下今天最重要的事", icon: "📝", tone: "orange" },
  { id: "stretch", title: "伸展身体 2 分钟", icon: "🙆", tone: "green" },
  { id: "read", title: "阅读 10 分钟", icon: "📖", tone: "cyan" },
  { id: "focus", title: "专心做一件事 20 分钟", icon: "⏱️", tone: "yellow" },
  { id: "tidy", title: "整理桌面 5 分钟", icon: "🗂️", tone: "green" },
  { id: "walk", title: "散步 10 分钟", icon: "👟", tone: "orange" },
  { id: "dishes", title: "洗净用过的餐具", icon: "🍽️", tone: "cyan" },
  { id: "connect", title: "问候一位亲友", icon: "💬", tone: "pink" },
  { id: "reflect", title: "记下今天的一件开心事", icon: "🌻", tone: "yellow" },
  { id: "prepare", title: "备好明天要用的东西", icon: "🎒", tone: "purple" }
];

function getTaskById(taskId) {
  return TASK_POOL.find((task) => task.id === taskId);
}

function drawDailyTasks(dateKey, count = 9) {
  const shuffled = seededShuffle(TASK_POOL, hashString(dateKey));
  return shuffled.slice(0, count).map((task) => task.id);
}

function seededShuffle(items, seed) {
  const copy = [...items];
  let state = seed || 1;

  for (let index = copy.length - 1; index > 0; index -= 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const swapIndex = state % (index + 1);
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }

  return copy;
}

function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

window.DailyTasks = {
  TASK_POOL,
  getTaskById,
  drawDailyTasks
};
})();
