import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
function argValue(name, fallback) {
  const direct = args.indexOf(`--${name}`);
  if (direct >= 0 && args[direct + 1]) return args[direct + 1];
  const inline = args.find((v) => v.startsWith(`--${name}=`));
  return inline ? inline.slice(name.length + 3) : fallback;
}
const host = argValue("host", "127.0.0.1");
const port = Number(argValue("port", "7100"));
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/favicon.ico") { res.writeHead(204); res.end(); return; }
    if (pathname === "/") pathname = "/index.html";
    const file = path.resolve(root, `.${pathname}`);
    if (file !== root && !file.startsWith(root + path.sep)) {
      res.writeHead(403); res.end("Forbidden"); return;
    }
    const info = await stat(file);
    if (!info.isFile()) { res.writeHead(404); res.end("Not found"); return; }
    const type = mime[path.extname(file)] || "application/octet-stream";
    const size = info.size;

    // 真正的 Range 支持：媒体元素靠它读文件末尾的 granule 来算时长 / 拖动进度。
    // 之前只回 Accept-Ranges 却整包 200，浏览器会把时长按码率估算（149.5s 报成 136.2s），
    // 循环点因此提前十几秒把尾巴切掉。
    const range = req.headers.range;
    const match = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (match && (match[1] || match[2])) {
      let start = match[1] === "" ? null : Number(match[1]);
      let end = match[2] === "" ? null : Number(match[2]);
      if (start === null) { start = Math.max(0, size - end); end = size - 1; }
      else if (end === null || end >= size) { end = size - 1; }
      if (start > end || start >= size) {
        res.writeHead(416, { "Content-Range": `bytes */${size}` });
        res.end();
        return;
      }
      const body = await readFile(file);
      res.writeHead(206, {
        "Content-Type": type,
        "Content-Length": end - start + 1,
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Accept-Ranges": "bytes",
        "Cache-Control": "no-store",
      });
      res.end(body.subarray(start, end + 1));
      return;
    }

    const body = await readFile(file);
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Length": size,
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
    });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
});
server.listen(port, host, () => console.log(`碳途纪元 Web 版：http://${host}:${port}/`));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
