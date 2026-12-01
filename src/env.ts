import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

/**
 * The only variable read from `.env`. Everything else (especially
 * GITHUB_API_URL, which decides where the token is sent) must come from the
 * shell: a `.env` in the current directory may belong to a cloned repository
 * the user does not control.
 */
const ALLOWED_KEYS = new Set(['GITHUB_TOKEN']);

/**
 * Loads GITHUB_TOKEN from a dotenv file (default: `.env` in the current working
 * directory) into `process.env`. A variable already present in the environment
 * takes precedence, and a missing file is not an error.
 * @returns {string[]} Names of variables found in the file but ignored.
 */
export function loadDotEnv(filePath = '.env'): string[] {
  let content: string;
  try {
    content = readFileSync(filePath, 'utf8');
  } catch {
    return [];
  }

  const ignored: string[] = [];
  for (const [key, value] of Object.entries(parseEnv(content))) {
    if (!ALLOWED_KEYS.has(key)) {
      ignored.push(key);
    } else if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
  return ignored;
}
