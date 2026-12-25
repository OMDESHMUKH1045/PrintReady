import http from "node:http";
import worker from "../worker/index.js";
const port = Number(
  process.argv.includes("--port")
    ? process.argv[process.argv.indexOf("--port") + 1]
    : process.env.PORT || 8787,
);
http
  .createServer(async (req, res) => {
    try {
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
          headers: req.headers,
          body: chunks.length ? Buffer.concat(chunks) : undefined,
        }),
        process.env,
      );
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch {
      res.writeHead(400);
      res.end();
    }
  })
  .listen(port, process.env.HOST || "127.0.0.1", () =>
    console.log("PrintReady http://127.0.0.1:" + port),
  );
