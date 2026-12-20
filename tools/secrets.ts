/**
 * Loads each deployed copy's admin password from its file in `secrets/` (ignored by git) into
 * GitHub as a repository secret, which the deploy workflows pass on (design decision 35). Run
 * `npm run secrets:push` in the main checkout (worktrees are deleted, and their files with them):
 * the first time it makes the missing files from their examples, to fill in.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync } from 'node:fs';

/** Each copy's password file, and the GitHub secret it fills. */
export const SECRET_FILES = [
  { file: 'secrets/cloudflare.env', secret: 'ADMIN_PASSWORD', copy: 'the Cloudflare copy' },
  { file: 'secrets/pages.env', secret: 'PAGES_ADMIN_PASSWORD', copy: 'the GitHub Pages copy' },
] as const;

/** The setting in each file that holds the password. */
const PASSWORD_SETTING = 'ADMIN_PASSWORD';

/** What pushing secrets needs from outside: files, GitHub and the terminal. */
export interface SecretsIo {
  exists(path: string): boolean;
  read(path: string): string;
  copy(from: string, to: string): void;
  /** Sets a repository secret; throws if GitHub refuses. */
  setSecret(name: string, value: string): void;
  say(line: string): void;
}

/** The password in a file's text, or undefined when it has none yet. */
export function readPassword(text: string): string | undefined {
  for (const line of text.split(/\r?\n/)) {
    if (line.trimStart().startsWith('#')) continue;
    const at = line.indexOf('=');
    if (at < 0 || line.slice(0, at).trim() !== PASSWORD_SETTING) continue;
    return line.slice(at + 1).trim() || undefined;
  }
  return undefined;
}

/**
 * Make each missing file from its example, and set the secret of each file with a password. Never
 * says a password, even in an error.
 */
export function pushSecrets(io: SecretsIo): void {
  for (const { file, secret, copy } of SECRET_FILES) {
    if (!io.exists(file)) {
      io.copy(`${file}.example`, file);
      io.say(`Made ${file}: put ${copy}'s admin password in it, then run this again.`);
      continue;
    }
    const password = readPassword(io.read(file));
    if (!password) {
      io.say(`Skipped ${secret}: ${file} has no password yet.`);
      continue;
    }
    try {
      io.setSecret(secret, password);
    } catch (error) {
      const reason = (error instanceof Error ? error.message : String(error))
        .split(password)
        .join('***');
      // The cause is left off: its message could carry the password.
      // eslint-disable-next-line preserve-caught-error
      throw new Error(`Could not set ${secret} from ${file}: ${reason}`);
    }
    io.say(`Set ${secret} from ${file}.`);
  }
}

/** Files on disk, and `gh secret set`, which reads the value from its input, not its arguments. */
const DISK: SecretsIo = {
  exists: existsSync,
  read: (path) => readFileSync(path, 'utf8'),
  copy: (from, to) => copyFileSync(from, to),
  setSecret: (name, value) => {
    execFileSync('gh', ['secret', 'set', name], {
      input: value,
      stdio: ['pipe', 'ignore', 'pipe'],
    });
  },
  say: (line) => console.log(line),
};

if (import.meta.main) {
  try {
    pushSecrets(DISK);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
