import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { withCache } from './api/cache';
import { createHttpClient, HttpError, RateLimitError } from './api/http';
import { collectStats } from './collect';
import { loadDotEnv } from './env';
import { errorMessage } from './errors';
import { CliOptions, parseCliArgs, UsageError } from './parse-args';
import { renderReport } from './render/console';
import { buildJsonPayload } from './render/json';

const USAGE = `Usage: github-repo-stats <owner>/<repo> [--json] [--no-color] [--no-cache]
       github-repo-stats --help | --version

Reads the optional GITHUB_TOKEN environment variable (or GITHUB_TOKEN from a
.env file in the current directory) to raise rate limits and unlock the
traffic section (requires push access to the repository). GITHUB_API_URL
(GitHub Enterprise) is read only from the shell environment, never from .env.

API responses are cached in $XDG_CACHE_HOME/github-repo-stats (falling back
to ~/.cache/github-repo-stats) for 12 hours; set CACHE_TTL_HOURS to change
that window (0 keeps entries forever) or pass --no-cache to skip the cache
for a single run.`;

function describeFailure(error: unknown, options: CliOptions): string {
  if (error instanceof HttpError && error.status === 404) {
    return `Repository ${options.owner}/${options.repo} does not exist or is private (set GITHUB_TOKEN).`;
  }
  if (error instanceof RateLimitError) {
    return error.message;
  }
  return errorMessage(error);
}

async function printReport(options: CliOptions): Promise<void> {
  const client = withCache(
    createHttpClient({ token: process.env.GITHUB_TOKEN }),
    { enabled: options.cache },
  );
  const ref = { owner: options.owner, repo: options.repo };
  const report = await collectStats(client, ref);
  const output = options.json
    ? JSON.stringify(buildJsonPayload(report), null, 2)
    : renderReport(report, { color: options.color });
  console.log(output);
}

function packageVersion(): string {
  const pkg = JSON.parse(
    readFileSync(join(__dirname, '..', 'package.json'), 'utf8'),
  ) as { version: string };
  return pkg.version;
}

function warnIgnoredEnv(ignored: string[]): void {
  if (ignored.includes('GITHUB_API_URL')) {
    console.error(
      'Ignoring GITHUB_API_URL from .env: set it in the shell environment instead.',
    );
  }
}

// Handles --help and --version; returns the exit code, or null to continue.
function runInfoFlag(options: CliOptions): number | null {
  if (options.help) {
    console.log(USAGE);
    return 0;
  }
  if (options.version) {
    console.log(packageVersion());
    return 0;
  }
  return null;
}

async function runReport(options: CliOptions): Promise<number> {
  // The .env file may hold GITHUB_TOKEN; it is read only for a valid report run.
  warnIgnoredEnv(loadDotEnv());

  try {
    await printReport(options);
    return 0;
  } catch (error) {
    console.error(describeFailure(error, options));
    return 1;
  }
}

export async function run(argv: string[]): Promise<number> {
  let options: CliOptions;
  try {
    options = parseCliArgs(argv);
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`${error.message}\n\n${USAGE}`);
      return 1;
    }
    throw error;
  }

  return runInfoFlag(options) ?? runReport(options);
}
