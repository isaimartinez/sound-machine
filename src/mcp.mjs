// sm mcp: the eight tools of src/mcp-tools.mjs for a session of Claude, over stdin and stdout, with the official SDK. No accounts, no
// keys and no network, but for the address on this computer of a page that is too big to open as a file. It ends when who started it closes the pipe, and its slow jobs end with it.
import { mkdir, realpath } from "node:fs/promises";
import { Server } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { NAME, PROGRAM, VERSION, WORK } from "./folders.mjs";
import { stopAll } from "./job.mjs";
import { call, TOOLS } from "./mcp-tools.mjs";

const INSTRUCTIONS = `${NAME} turns a score, which you write as code, into finished music on this computer. Use it when the user wants a new song or a new version of one. Call guide before you write anything. You cannot hear: the user listens on the page that view makes, says what they think, and you change that. Never say that a song sounds good.`;
const BEAT = 5000; // ms between two signs of life, for clients that stop waiting when they hear nothing

function build() {
  const server = new Server({ name: NAME, version: VERSION }, { capabilities: { tools: {} }, instructions: INSTRUCTIONS });
  server.setRequestHandler("tools/list", async () => ({
    tools: TOOLS.map(({ name, title, description, input, reads }) => ({ name, title, description, inputSchema: input, annotations: { title, readOnlyHint: Boolean(reads), destructiveHint: false, openWorldHint: false } })),
  }));
  server.setRequestHandler("tools/call", async ({ params }, { mcpReq }) => {
    const token = mcpReq._meta?.progressToken, started = performance.now();
    let beats = 0;
    const timer = token !== undefined && setInterval(() => {
      mcpReq.notify({ method: "notifications/progress", params: { progressToken: token, progress: ++beats, message: `${params.name}: ${Math.round((performance.now() - started) / 1000)} s` } }).catch(() => {});
    }, BEAT);
    try {
      const { text, failed } = await call(params.name, params.arguments, { signal: mcpReq.signal });
      return { content: [{ type: "text", text }], isError: failed };
    } finally {
      clearInterval(timer);
    }
  });
  server.onclose = stopAll;
  return server;
}

export async function serve() {
  console.log = console.error; // stdout is only for the protocol
  await mkdir(WORK, { recursive: true });
  if ((await realpath(WORK)) === (await realpath(PROGRAM))) throw new Error("sm mcp needs a work folder of its own, and not the one of the program: a score that arrives from outside must not be trusted as one of this repo. Say another one with --work.");
  process.once("exit", stopAll);
  for (const name of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(name, () => process.exit());
  serveStdio(build);
}
