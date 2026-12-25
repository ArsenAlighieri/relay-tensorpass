import { createServer } from "node:http";
import worker from "./dist/server/index.js";
export function serve(port = 4173) {
  return createServer(async (req, res) => {
    const body = ["GET", "HEAD"].includes(req.method) ? undefined : req;
    const response = await worker.fetch(
      new Request("http://" + req.headers.host + req.url, {
        method: req.method,
        headers: req.headers,
        body,
        duplex: "half",
      }),
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  }).listen(port, "127.0.0.1");
}
if (import.meta.main) serve();
