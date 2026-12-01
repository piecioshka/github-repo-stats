import { afterEach, describe, expect, it, vi } from 'vitest';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { run } from './index';

const pkg = JSON.parse(
  readFileSync(join(__dirname, '..', 'package.json'), 'utf8'),
) as { version: string };

describe('run', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('prints usage and returns 1 for missing arguments', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const exitCode = await run([]);

    expect(exitCode).toEqual(1);
    expect(errorSpy.mock.calls.flat().join('\n')).toContain('Usage:');
  });

  it('prints usage to stdout and returns 0 for --help', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const exitCode = await run(['--help']);

    expect(exitCode).toEqual(0);
    expect(logSpy.mock.calls.flat().join('\n')).toContain('Usage:');
  });

  it('prints the package version and returns 0 for --version', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const exitCode = await run(['--version']);

    expect(exitCode).toEqual(0);
    expect(logSpy.mock.calls.flat()).toEqual([pkg.version]);
  });

  it('reports a missing repository and returns 1 on 404', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: 'Not Found' }), {
          status: 404,
        }),
      ),
    );

    const exitCode = await run(['a/does-not-exist']);

    expect(exitCode).toEqual(1);
    expect(errorSpy.mock.calls.flat().join('\n')).toMatch(
      /does not exist or is private/,
    );
  });
});
