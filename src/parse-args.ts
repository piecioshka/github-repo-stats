import { parseArgs } from 'node:util';

import { errorMessage } from './errors';

export class UsageError extends Error {}

export interface CliOptions {
  owner: string;
  repo: string;
  json: boolean;
  color: boolean;
  cache: boolean;
  help: boolean;
  version: boolean;
}

const REPO_PATTERN = /^([\w.-]+)\/([\w.-]+)$/;

function parseRepoArgument(argument: string): { owner: string; repo: string } {
  let candidate = argument;
  const hasScheme = candidate.includes('://');

  if (hasScheme || candidate.startsWith('github.com/')) {
    const url = new URL(hasScheme ? candidate : `https://${candidate}`);
    if (url.hostname !== 'github.com') {
      throw new UsageError(`Unsupported host: ${url.hostname}`);
    }
    candidate = url.pathname.replace(/^\/+|\/+$/g, '');
  }

  candidate = candidate.replace(/\.git$/, '');

  const match = candidate.match(REPO_PATTERN);
  if (!match) {
    throw new UsageError(`Invalid repository: ${argument}`);
  }

  return { owner: match[1], repo: match[2] };
}

export function parseCliArgs(argv: string[]): CliOptions {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        json: { type: 'boolean', default: false },
        'no-color': { type: 'boolean', default: false },
        'no-cache': { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
        version: { type: 'boolean', short: 'v', default: false },
      },
    });
  } catch (error) {
    throw new UsageError(errorMessage(error));
  }

  const help = parsed.values.help === true;
  const version = parsed.values.version === true;
  const [repoArgument] = parsed.positionals;

  if (help || version) {
    return {
      owner: '',
      repo: '',
      json: false,
      color: true,
      cache: true,
      help,
      version,
    };
  }

  if (!repoArgument) {
    throw new UsageError('Missing repository argument');
  }

  const { owner, repo } = parseRepoArgument(repoArgument);

  return {
    owner,
    repo,
    json: parsed.values.json === true,
    color: parsed.values['no-color'] !== true,
    cache: parsed.values['no-cache'] !== true,
    help: false,
    version: false,
  };
}
