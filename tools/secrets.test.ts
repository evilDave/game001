import { describe, expect, it } from 'vitest';
import { pushSecrets, readPassword, SECRET_FILES, type SecretsIo } from './secrets.ts';

/** Files in memory, GitHub's secrets as a map, and what was said. */
function fakeIo(files: Record<string, string>, refuse?: (value: string) => string) {
  const secrets = new Map<string, string>();
  const said: string[] = [];
  const io: SecretsIo = {
    exists: (path) => path in files,
    read: (path) => files[path],
    copy: (from, to) => {
      files[to] = files[from];
    },
    setSecret: (name, value) => {
      if (refuse) throw new Error(refuse(value));
      secrets.set(name, value);
    },
    say: (line) => said.push(line),
  };
  return { io, secrets, said, files };
}

const [CLOUDFLARE, PAGES] = SECRET_FILES;
const EXAMPLES = {
  [`${CLOUDFLARE.file}.example`]: '# note\nADMIN_PASSWORD=\n',
  [`${PAGES.file}.example`]: '# note\nADMIN_PASSWORD=\n',
};

describe('readPassword', () => {
  it('reads the password, ignoring notes and spaces round it', () => {
    expect(readPassword('# ADMIN_PASSWORD=not this\nADMIN_PASSWORD= s3cret \n')).toBe('s3cret');
  });

  it('keeps an equals sign inside the password', () => {
    expect(readPassword('ADMIN_PASSWORD=a=b')).toBe('a=b');
  });

  it('has none when the line is empty or missing', () => {
    expect(readPassword('ADMIN_PASSWORD=\n')).toBeUndefined();
    expect(readPassword('# nothing here\n')).toBeUndefined();
  });
});

describe('pushSecrets', () => {
  it('makes the missing files from their examples, and sets nothing yet', () => {
    const { io, secrets, said, files } = fakeIo({ ...EXAMPLES });
    pushSecrets(io);
    expect(files[CLOUDFLARE.file]).toBe(EXAMPLES[`${CLOUDFLARE.file}.example`]);
    expect(files[PAGES.file]).toBeDefined();
    expect(secrets.size).toBe(0);
    expect(said.join('\n')).toContain(`Made ${CLOUDFLARE.file}`);
  });

  it('sets each secret from its file, and skips a file with no password', () => {
    const { io, secrets, said } = fakeIo({
      ...EXAMPLES,
      [CLOUDFLARE.file]: 'ADMIN_PASSWORD=live-one\n',
      [PAGES.file]: 'ADMIN_PASSWORD=\n',
    });
    pushSecrets(io);
    expect(secrets.get(CLOUDFLARE.secret)).toBe('live-one');
    expect(secrets.has(PAGES.secret)).toBe(false);
    expect(said.join('\n')).toContain(`Skipped ${PAGES.secret}`);
  });

  it('never says a password, even when GitHub refuses it', () => {
    const { io, said } = fakeIo(
      { ...EXAMPLES, [CLOUDFLARE.file]: 'ADMIN_PASSWORD=live-one\n', [PAGES.file]: '' },
      (value) => `gh failed on ${value}`,
    );
    expect(() => pushSecrets(io)).toThrow(/gh failed on \*\*\*/);
    try {
      pushSecrets(io);
    } catch (error) {
      expect(String(error)).not.toContain('live-one');
    }
    expect(said.join('\n')).not.toContain('live-one');
  });
});
