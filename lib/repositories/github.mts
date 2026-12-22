import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { gunzipSync } from "node:zlib";

const maximumArchiveBytes = 80 * 1024 * 1024;
const maximumExpandedBytes = 300 * 1024 * 1024;
const maximumArchiveFiles = 40_000;

export interface GitHubRepository {
  owner: string;
  name: string;
  url: string;
}

export interface FetchedRepository extends GitHubRepository {
  commitSha: string;
  root: string;
  cleanup: () => Promise<void>;
}

function invalidRepositoryUrl(): Error {
  return new Error("Enter a public GitHub repository URL such as https://github.com/owner/repository.");
}

export function parseGitHubRepositoryUrl(value: string): GitHubRepository {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw invalidRepositoryUrl();
  }
  if (url.protocol !== "https:" || url.hostname !== "github.com" || url.port || url.username || url.password || url.search || url.hash) {
    throw invalidRepositoryUrl();
  }
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length !== 2) throw invalidRepositoryUrl();
  const [owner, rawName] = parts;
  const name = rawName.replace(/\.git$/i, "");
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(name) || owner === "." || owner === ".." || name === "." || name === "..") {
    throw invalidRepositoryUrl();
  }
  const normalizedOwner = owner.toLowerCase();
  const normalizedName = name.toLowerCase();
  return {
    owner: normalizedOwner,
    name: normalizedName,
    url: `https://github.com/${normalizedOwner}/${normalizedName}`,
  };
}

async function githubJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      accept: "application/vnd.github+json",
      "user-agent": "DevLens repository parser",
      "x-github-api-version": "2022-11-28",
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status === 404) throw new Error("GitHub could not find this public repository.");
  if (response.status === 403 || response.status === 429) {
    throw new Error("GitHub's unauthenticated API rate limit was reached. Try again later.");
  }
  if (!response.ok) throw new Error(`GitHub repository lookup failed with HTTP ${response.status}.`);
  return await response.json() as T;
}

async function readLimitedBody(response: Response) {
  if (!response.body) throw new Error("GitHub returned an empty repository archive.");
  const length = Number(response.headers.get("content-length") ?? 0);
  if (length > maximumArchiveBytes) throw new Error("The repository archive is larger than the 80 MiB download limit.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximumArchiveBytes) {
        await reader.cancel();
        throw new Error("The repository archive is larger than the 80 MiB download limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
}

function tarString(header: Buffer, start: number, length: number) {
  const end = header.indexOf(0, start);
  return header.toString("utf8", start, end < 0 || end > start + length ? start + length : end);
}

function tarOctal(header: Buffer, start: number, length: number) {
  const value = tarString(header, start, length).trim().replace(/\0.*$/, "");
  if (!value) return 0;
  const parsed = Number.parseInt(value, 8);
  if (!Number.isSafeInteger(parsed) || parsed < 0) throw new Error("GitHub returned an invalid archive entry size.");
  return parsed;
}

async function extractGitHubTarball(archive: Buffer, destination: string) {
  let tar: Buffer;
  try {
    tar = gunzipSync(archive, { maxOutputLength: maximumExpandedBytes });
  } catch {
    throw new Error("GitHub returned an invalid or oversized repository archive.");
  }

  let offset = 0;
  let extractedBytes = 0;
  let extractedFiles = 0;
  let nextLongPath: string | null = null;
  await mkdir(destination, { recursive: true });
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;
    const name = tarString(header, 0, 100);
    const prefix = tarString(header, 345, 155);
    const size = tarOctal(header, 124, 12);
    const type = String.fromCharCode(header[156] || 48);
    const dataOffset = offset + 512;
    if (dataOffset + size > tar.length) throw new Error("GitHub returned a truncated repository archive.");

    if (type === "L") {
      nextLongPath = tar.subarray(dataOffset, dataOffset + size).toString("utf8").replace(/\0.*$/, "");
      offset = dataOffset + Math.ceil(size / 512) * 512;
      continue;
    }
    if (type === "x") {
      const records = tar.subarray(dataOffset, dataOffset + size).toString("utf8");
      const pathRecord = records.split("\n").find((record) => /^\d+ path=/.test(record));
      if (pathRecord) nextLongPath = pathRecord.replace(/^\d+ path=/, "");
      offset = dataOffset + Math.ceil(size / 512) * 512;
      continue;
    }

    const archivePath = nextLongPath ?? (prefix ? `${prefix}/${name}` : name);
    nextLongPath = null;

    const components = archivePath.replaceAll("\\", "/").split("/").filter(Boolean);
    const relativeParts = components.slice(1);
    const safe = relativeParts.length > 0 && relativeParts.every((part) => part !== "." && part !== "..");
    if ((type === "0" || type === "\0") && safe) {
      extractedFiles += 1;
      extractedBytes += size;
      if (extractedFiles > maximumArchiveFiles) throw new Error("The repository archive contains more than 40,000 files.");
      if (extractedBytes > maximumExpandedBytes) throw new Error("The expanded repository is larger than the 300 MiB limit.");
      const outputPath = path.resolve(destination, ...relativeParts);
      if (!outputPath.startsWith(`${path.resolve(destination)}${path.sep}`)) {
        throw new Error("The repository archive contains an unsafe path.");
      }
      await mkdir(path.dirname(outputPath), { recursive: true });
      await writeFile(outputPath, tar.subarray(dataOffset, dataOffset + size), { flag: "wx" });
    }
    offset = dataOffset + Math.ceil(size / 512) * 512;
  }
  if (extractedFiles === 0) throw new Error("The repository archive did not contain any files.");
}

export async function fetchPublicGitHubRepository(
  repository: GitHubRepository,
  onSelecting: () => Promise<void>,
): Promise<FetchedRepository> {
  const repositoryApi = `https://api.github.com/repos/${repository.owner}/${repository.name}`;
  const metadata = await githubJson<{ default_branch: string; full_name: string; name: string }>(repositoryApi);
  const commit = await githubJson<{ sha: string }>(`${repositoryApi}/commits/${encodeURIComponent(metadata.default_branch)}`);
  if (!/^[a-f0-9]{40}$/i.test(commit.sha)) throw new Error("GitHub returned an invalid commit SHA.");

  const archiveResponse = await fetch(
    `https://codeload.github.com/${repository.owner}/${repository.name}/tar.gz/${commit.sha}`,
    { signal: AbortSignal.timeout(60_000) },
  );
  if (archiveResponse.status === 404) throw new Error("GitHub could not download the repository at the selected commit.");
  if (!archiveResponse.ok) throw new Error(`GitHub archive download failed with HTTP ${archiveResponse.status}.`);

  const archive = await readLimitedBody(archiveResponse);
  await onSelecting();
  const temporaryDirectory = await mkdtemp(path.join(tmpdir(), "devlens-repository-"));
  const root = path.join(temporaryDirectory, "repository");
  try {
    await extractGitHubTarball(archive, root);
  } catch (error) {
    await rm(temporaryDirectory, { recursive: true, force: true });
    throw error;
  }

  const [owner, name] = metadata.full_name.split("/");
  return {
    owner,
    name: metadata.name,
    url: `https://github.com/${owner.toLowerCase()}/${name.toLowerCase()}`,
    commitSha: commit.sha,
    root,
    cleanup: () => rm(temporaryDirectory, { recursive: true, force: true }),
  };
}
