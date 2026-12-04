// Entry program for the boost-x-daily-20261204-0800 make.fun entry.
// The entry itself is the four X posts named in POSTS.json; this program
// only hands that list to the grader, validated and byte-stable per run.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const POST_LIMIT = 4;
const POST_SHAPE = /^https:\/\/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]+)\/status\/([0-9]+)$/;

function reject(reason: string): never {
  throw new Error(`POSTS.json rejected: ${reason}`);
}

function readPostList(botDir: string): string[] {
  const filePath = path.join(botDir, "POSTS.json");
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    reject("the file could not be parsed as JSON");
  }
  const posts = (parsed as { posts?: unknown } | null)?.posts;
  if (!Array.isArray(posts)) reject("the posts field is missing or not a list");
  if (posts.length === 0) reject("the list is empty");
  if (posts.length > POST_LIMIT) reject(`the list holds more than ${POST_LIMIT} posts`);
  const owners = new Set<string>();
  const ids = new Set<string>();
  for (const item of posts) {
    const hit = typeof item === "string" ? POST_SHAPE.exec(item) : null;
    if (!hit) reject(`not a plain X post address: ${String(item)}`);
    owners.add(hit[1].toLowerCase());
    if (ids.has(hit[2])) reject(`the same post is listed twice: ${hit[2]}`);
    ids.add(hit[2]);
  }
  if (owners.size !== 1) reject("the posts come from more than one X account");
  return posts as string[];
}

// Rendering is kept apart from reading so the output shape has exactly
// one definition: two-space indent, list order preserved, one final
// newline. The grader may run this program twice and compares the bytes,
// so nothing time- or order-dependent may leak into the rendered text.
function renderPostList(posts: string[]): string {
  return JSON.stringify({ posts }, null, 2) + "\n";
}

function run(): void {
  const ownDir = path.dirname(fileURLToPath(import.meta.url));
  const botDir = process.env.MAKEFUN_BOT_DIR ?? ownDir;
  const posts = readPostList(botDir);
  const text = renderPostList(posts);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  fs.mkdirSync(outDir, { recursive: true });
  const target = path.join(outDir, "POSTS.json");
  fs.writeFileSync(target, text, "utf8");
  fs.chmodSync(target, 0o644);
  if (fs.readFileSync(target, "utf8") !== text) reject("the written copy differs");
  console.log(`POSTS.json handed over with ${posts.length} post(s)`);
  posts.forEach((url) => console.log(` - ${url}`));
}

run();
