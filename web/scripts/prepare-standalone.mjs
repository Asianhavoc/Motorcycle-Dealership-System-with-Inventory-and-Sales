import { cpSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const projectRoot = process.cwd();
const standaloneRoot = join(projectRoot, ".next", "standalone");
const standaloneServer = join(standaloneRoot, "server.js");

if (!existsSync(standaloneServer)) {
  throw new Error("Next.js standalone server was not generated at .next/standalone/server.js.");
}

const staticSource = join(projectRoot, ".next", "static");
const staticDestination = join(standaloneRoot, ".next", "static");
mkdirSync(join(standaloneRoot, ".next"), { recursive: true });
cpSync(staticSource, staticDestination, { recursive: true, force: true });
mkdirSync(join(standaloneRoot, ".next", "cache"), { recursive: true });

const publicSource = join(projectRoot, "public");
if (existsSync(publicSource)) {
  cpSync(publicSource, join(standaloneRoot, "public"), { recursive: true, force: true });
}
