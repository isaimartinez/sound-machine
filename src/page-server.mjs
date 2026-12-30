// A page over 20 MB does not open in the Claude app as a file, and it does from an address of this computer. This gives that address: only on
// 127.0.0.1, only the pages that were asked for, each one behind a random name, and only while the process lives.
import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { basename } from "node:path";

const pages = new Map(); // address without the host -> path
let starting;

async function answer({ method, url, headers }, response) {
  const no = (code) => response.writeHead(code).end();
  const path = pages.get(url), { port } = response.socket.address();
  // Another website that points its own name at this computer comes with that name here.
  if (headers.host !== `127.0.0.1:${port}`) return no(403);
  if (!path) return no(404);
  if (method !== "GET" && method !== "HEAD") return no(405);
  const { size } = await stat(path);
  response.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-length": size, "cache-control": "no-store", "x-content-type-options": "nosniff" });
  if (method === "HEAD") return response.end();
  createReadStream(path).on("error", () => response.destroy()).pipe(response);
}

const start = () => new Promise((resolve, reject) => {
  const server = createServer((request, response) => answer(request, response).catch(() => (response.headersSent ? response.destroy() : response.writeHead(404).end())));
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => resolve(server));
});

/** The address of a page. The same page keeps its address. With `hold`, the process stays alive for it; without it, the server ends with the process. */
export async function addressOf(path, { hold = false } = {}) {
  starting ??= start().catch((error) => { starting = undefined; throw error; });
  const server = await starting;
  if (hold) server.ref(); else server.unref();
  let route = [...pages].find(([, known]) => known === path)?.[0];
  if (!route) pages.set(route = `/${randomUUID()}/${encodeURIComponent(basename(path))}`, path);
  return `http://127.0.0.1:${server.address().port}${route}`;
}

export async function stopPages() {
  const server = await starting?.catch(() => {});
  starting = undefined;
  pages.clear();
  if (server) await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });
}
