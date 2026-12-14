(() => {
const STORAGE_KEY = "daily-nine-grid-records-v1";

class DailyRecordStore {
  constructor() {
    this.fileHandle = null;
    this.serverAvailable = location.protocol === "http:" || location.protocol === "https:";
  }

  async load() {
    if (this.serverAvailable) {
      try {
        const response = await fetch("/api/records", { cache: "no-store" });
        if (response.ok) {
          const store = normalizeStore(await response.json());
          localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
          return store;
        }
      } catch {
        this.serverAvailable = false;
      }
    }

    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { version: 1, records: {} };
    }

    try {
      return normalizeStore(JSON.parse(raw));
    } catch {
      return { version: 1, records: {} };
    }
  }

  async save(store) {
    const normalized = normalizeStore(store);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));

    if (!this.serverAvailable) {
      return normalized;
    }

    const response = await fetch("/api/records", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(normalized)
    });

    if (!response.ok) {
      throw new Error("写入 JSON 文件失败。");
    }

    return normalizeStore(await response.json());
  }

  async importFromFile(file) {
    const text = await file.text();
    const store = normalizeStore(JSON.parse(text));
    await this.save(store);
    return store;
  }

  exportToDownload(store) {
    const payload = JSON.stringify(normalizeStore(store), null, 2);
    const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `daily-nine-grid-records-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  canUseFileSystemAccess() {
    return "showOpenFilePicker" in window && "showSaveFilePicker" in window;
  }

  async openWritableFile() {
    if (!this.canUseFileSystemAccess()) {
      throw new Error("当前浏览器不支持直接写入本地文件，请使用导入/导出。");
    }

    const [handle] = await window.showOpenFilePicker({
      types: [
        {
          description: "JSON 记录文件",
          accept: { "application/json": [".json"] }
        }
      ],
      multiple: false
    });
    this.fileHandle = handle;
    const file = await handle.getFile();
    return this.importFromFile(file);
  }

  async writeSelectedFile(store) {
    if (!this.fileHandle) {
      throw new Error("请先选择一个记录文件。");
    }

    const writable = await this.fileHandle.createWritable();
    await writable.write(`${JSON.stringify(normalizeStore(store), null, 2)}\n`);
    await writable.close();
  }

  getSaveModeLabel() {
    return this.serverAvailable ? "自动保存到 data/daily-records.json" : "自动保存到浏览器本地";
  }
}

function normalizeStore(value) {
  const records = value?.records && typeof value.records === "object" ? value.records : {};
  return {
    version: 1,
    records
  };
}

window.DailyStorage = {
  DailyRecordStore,
  normalizeStore
};
})();
