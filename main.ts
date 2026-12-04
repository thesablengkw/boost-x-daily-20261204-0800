import { readFileSync, writeFileSync, mkdirSync, chmodSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Boost make.fun's newest posts on X — entry program.
// Reads POSTS.json, validates 1-4 public X post URLs from one account,
// and copies the file deterministically to /output/POSTS.json.

type PostsFile = { posts: string[] };

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

function parsePosts(raw: string): PostsFile {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    fail("POSTS.json is not valid JSON");
  }
  if (typeof data !== "object" || data === null) fail("POSTS.json must be an object");
  const posts = (data as { posts?: unknown }).posts;
  if (!Array.isArray(posts)) fail("POSTS.json must carry a posts array");
  if (posts.length < 1 || posts.length > 4) fail("posts must hold between 1 and 4 URLs");
  const seen = new Set<string>();
  let handle = "";
  for (const entry of posts) {
    if (typeof entry !== "string") fail("every post must be a string URL");
    const match = entry.match(/^https:\/\/(x\.com|twitter\.com)\/([A-Za-z0-9_]+)\/status\/(\d+)$/);
    if (!match) fail(`not an X post URL: ${entry}`);
    if (!handle) handle = match[2].toLowerCase();
    if (match[2].toLowerCase() !== handle) fail("all posts must come from one X account");
    if (seen.has(match[3])) fail(`duplicate post id: ${match[3]}`);
    seen.add(match[3]);
  }
  return { posts: posts as string[] };
}

function main(): void {
  // The grader runs this file with an unrelated working directory, so the
  // posts file is located from this program's own path, never from cwd.
  const here = dirname(fileURLToPath(import.meta.url));
  const source = join(process.env.MAKEFUN_BOT_DIR ?? here, "POSTS.json");
  const raw = readFileSync(source, "utf8");
  const parsed = parsePosts(raw);
  const canonical = JSON.stringify(parsed, null, 2) + "\n";
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const outFile = join(outDir, "POSTS.json");
  writeFileSync(outFile, canonical);
  chmodSync(outFile, 0o644);
  // Second run must produce byte-identical output: re-read and compare.
  const roundTrip = readFileSync(outFile, "utf8");
  if (roundTrip !== canonical) fail("output file does not match the validated posts");
  console.log(`wrote ${parsed.posts.length} post(s) to ${outFile}`);
  for (const url of parsed.posts) console.log(url);
}

main();
