import http from "node:http";
import { readFile } from "node:fs/promises";
import worker from "../worker/index.js";
const host = process.env.HOST || "127.0.0.1";
const local = ["127.0.0.1", "localhost", "::1"].includes(host);
const port = Number(
  process.argv.includes("--port")
    ? process.argv[process.argv.indexOf("--port") + 1]
    : process.env.PORT || 8787,
);
http
  .createServer(async (req, res) => {
    try {
      const media = new Map([
        ["/PrintReady-Demo.mp4", "video/mp4"],
        ["/captions.vtt", "text/vtt; charset=utf-8"],
        ["/preview.jpg", "image/jpeg"],
      ]);
      if (req.method === "GET" && media.has(req.url)) {
        const bytes = await readFile(
          new URL("../public-demo" + req.url, import.meta.url),
        );
        res.writeHead(200, {
          "Content-Type": media.get(req.url),
          "Content-Length": bytes.length,
        });
        res.end(bytes);
        return;
      }
      let chunks = [],
        size = 0;
      for await (let b of req) {
        size += b.length;
        if (size > 1600000) {
          res.writeHead(413);
          res.end();
          return;
        }
        chunks.push(b);
      }
      let r = await worker.fetch(
        new Request("http://localhost" + req.url, {
          method: req.method,
          headers: {
            ...req.headers,
            "x-printready-client": req.socket.remoteAddress || "unknown",
          },
          body: chunks.length ? Buffer.concat(chunks) : undefined,
        }),
        process.env,
        { local },
      );
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch {
      res.writeHead(400);
      res.end();
    }
  })
  .listen(port, host, () => console.log("PrintReady http://127.0.0.1:" + port));
