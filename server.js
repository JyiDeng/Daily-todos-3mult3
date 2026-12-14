const http = require("http");
const fs = require("fs/promises");
const path = require("path");

// 默认使用 5173；也可以通过 PORT 环境变量改为其他端口。
const PORT = Number(process.env.PORT || 5173);
const ROOT_DIR = __dirname;
const DATA_FILE = path.join(ROOT_DIR, "data", "daily-records.json");

const MIME_TYPES = {
  ".html": "text/html;charset=utf-8",
  ".css": "text/css;charset=utf-8",
  ".js": "application/javascript;charset=utf-8",
  ".json": "application/json;charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp3": "audio/mpeg",
  ".svg": "image/svg+xml;charset=utf-8"
};

const server = http.createServer(async (request, response) => {
  try {
    if (request.url === "/api/records" && request.method === "GET") {
      return sendJson(response, await readRecords());
    }

    if (request.url === "/api/records" && request.method === "PUT") {
      const payload = await readRequestBody(request);
      const data = normalizeStore(JSON.parse(payload || "{}"));
      await writeRecords(data);
      return sendJson(response, data);
    }

    if (request.url?.startsWith("/api/")) {
      return sendText(response, 404, "Not found");
    }

    return serveStatic(request, response);
  } catch (error) {
    const message = error instanceof SyntaxError ? "Invalid JSON" : "Server error";
    return sendText(response, error instanceof SyntaxError ? 400 : 500, message);
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`每日九宫格已启动：http://127.0.0.1:${PORT}`);
  console.log(`记录文件：${DATA_FILE}`);
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`端口 ${PORT} 已被其他程序占用，无法启动。请换一个端口，或先停掉占用该端口的程序。`);
  } else {
    console.error(error);
  }
  process.exit(1);
});

async function serveStatic(request, response) {
  const url = new URL(request.url || "/", `http://127.0.0.1:${PORT}`);
  const pathname = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const filePath = path.resolve(ROOT_DIR, `.${pathname}`);

  if (!/^\/(?:index\.html|src\/[a-z]+\.(?:js|css)|music\.mp3)$/.test(pathname)) {
    return sendText(response, 403, "Forbidden");
  }

  try {
    const file = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": "no-store, max-age=0, must-revalidate"
    });
    response.end(file);
  } catch {
    sendText(response, 404, "Not found");
  }
}

async function readRecords() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    return normalizeStore(JSON.parse(raw));
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
    const emptyStore = { version: 1, records: {} };
    await writeRecords(emptyStore);
    return emptyStore;
  }
}

async function writeRecords(store) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, `${JSON.stringify(normalizeStore(store), null, 2)}\n`, "utf8");
}

function normalizeStore(value) {
  const records = value?.records && typeof value.records === "object" ? value.records : {};
  return {
    version: 1,
    records
  };
}

function readRequestBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        request.destroy(new Error("Request body too large"));
      }
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

function sendJson(response, data) {
  response.writeHead(200, { "Content-Type": "application/json;charset=utf-8" });
  response.end(JSON.stringify(data));
}

function sendText(response, status, text) {
  response.writeHead(status, { "Content-Type": "text/plain;charset=utf-8" });
  response.end(text);
}
