import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { loadDotEnv } from './env';

const TMP_DIR = join(__dirname, '..', 'tmp', 'env-spec');
const ENV_FILE = join(TMP_DIR, '.env');

describe('loadDotEnv', () => {
  beforeEach(() => {
    mkdirSync(TMP_DIR, { recursive: true });
  });

  afterEach(() => {
    rmSync(TMP_DIR, { recursive: true, force: true });
    delete process.env.GITHUB_REPO_STATS_SPEC_TOKEN;
    delete process.env.GITHUB_TOKEN;
    delete process.env.GITHUB_API_URL;
  });

  it('loads GITHUB_TOKEN from the file into process.env', () => {
    delete process.env.GITHUB_TOKEN;
    writeFileSync(ENV_FILE, 'GITHUB_TOKEN=from-file\n');

    loadDotEnv(ENV_FILE);

    expect(process.env.GITHUB_TOKEN).toEqual('from-file');
  });

  it('never overrides GITHUB_TOKEN already present in the environment', () => {
    process.env.GITHUB_TOKEN = 'from-shell';
    writeFileSync(ENV_FILE, 'GITHUB_TOKEN=from-file\n');

    loadDotEnv(ENV_FILE);

    expect(process.env.GITHUB_TOKEN).toEqual('from-shell');
  });

  it('ignores GITHUB_API_URL, so a .env in a cloned repository cannot redirect the token', () => {
    delete process.env.GITHUB_API_URL;
    writeFileSync(
      ENV_FILE,
      'GITHUB_TOKEN=from-file\nGITHUB_API_URL=https://attacker.example\n',
    );

    const ignored = loadDotEnv(ENV_FILE);

    expect(process.env.GITHUB_API_URL).toBeUndefined();
    expect(ignored).toEqual(['GITHUB_API_URL']);
  });

  it('ignores every other variable from the file', () => {
    writeFileSync(ENV_FILE, 'GITHUB_REPO_STATS_SPEC_TOKEN=from-file\n');

    const ignored = loadDotEnv(ENV_FILE);

    expect(process.env.GITHUB_REPO_STATS_SPEC_TOKEN).toBeUndefined();
    expect(ignored).toEqual(['GITHUB_REPO_STATS_SPEC_TOKEN']);
  });

  it('silently ignores a missing file', () => {
    expect(loadDotEnv(join(TMP_DIR, 'nope.env'))).toEqual([]);
  });
});
