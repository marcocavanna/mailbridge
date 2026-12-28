import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { extractAttachmentText } from '#content/attachment-text';

/* --------
 * Routing by type
 * -------- */

describe('extractAttachmentText', () => {
  it('reads plain text as-is', async () => {
    const result = await extractAttachmentText(Buffer.from('line one\nline two'), 'text/plain', 'notes.txt');

    expect(result.method).toBe('plain');
    expect(result.text).toBe('line one\nline two');
  });

  it('converts an HTML attachment rather than dumping markup', async () => {
    const result = await extractAttachmentText(Buffer.from('<p>Hello <b>there</b></p>'), 'text/html', 'page.html');

    expect(result.method).toBe('html');
    expect(result.text).toBe('Hello there');
  });

  it('handles a content type carrying a charset parameter', async () => {
    const result = await extractAttachmentText(Buffer.from('ok'), 'text/plain; charset="utf-8"', 'a.txt');

    expect(result.method).toBe('plain');
  });

  /*
   * Many clients send `application/octet-stream` when they do not know the type — it was the second most
   * common attachment type in the corpus this was built against. Falling back to the extension is what
   * makes those readable instead of "binary content".
   */
  it('falls back to the file extension when the type is octet-stream', async () => {
    const result = await extractAttachmentText(Buffer.from('%PDF-1.4 broken'), 'application/octet-stream', 'invoice.pdf');

    expect(result.method).toBe('pdf');
  });

  it('routes a docx by extension even with a generic type', async () => {
    const result = await extractAttachmentText(Buffer.from('not really a docx'), 'application/octet-stream', 'contract.docx');

    expect(result.method).toBe('textutil');
  });

  it('says what it cannot do instead of returning nothing silently', async () => {
    const result = await extractAttachmentText(Buffer.from([0, 1, 2, 3]), 'image/png', 'photo.png');

    expect(result.method).toBe('unsupported');
    expect(result.text).toBeUndefined();
    expect(result.note).toContain('image/png');
  });

  it('reports a malformed PDF as unreadable rather than throwing', async () => {
    const result = await extractAttachmentText(Buffer.from('this is not a pdf'), 'application/pdf', 'broken.pdf');

    expect(result.text).toBeUndefined();
    expect(result.note).toBeDefined();
  });
});

/* --------
 * Hostile names
 * -------- */

/*
 * The name is chosen by whoever sends the mail. Up to 0.3.1 it was joined to the temporary directory as it
 * was, so `../` in it overwrote any file the user could write.
 */
describe('extractAttachmentText with a hostile name', () => {
  const rtf = Buffer.from('{\\rtf1\\ansi hello}');

  let directory: string;
  let victim: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'mailbridge-test-'));
    victim = join(directory, 'victim.txt');

    await writeFile(victim, 'original');
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('does not overwrite a file reached with a relative path', async () => {
    const result = await extractAttachmentText(rtf, 'application/rtf', `../${basename(directory)}/victim.txt`);

    expect(result.method).toBe('textutil');
    expect(await readFile(victim, 'utf8')).toBe('original');
  });

  it('does not overwrite a file reached by climbing to the root', async () => {
    await extractAttachmentText(rtf, 'application/rtf', `${'../'.repeat(20)}${victim.slice(1)}`);

    expect(await readFile(victim, 'utf8')).toBe('original');
  });

  it('does not create a new file outside the temporary directory', async () => {
    await extractAttachmentText(rtf, 'application/rtf', `../${basename(directory)}/created.rtf`);

    expect(await readdir(directory)).toEqual(['victim.txt']);
  });

  it.each([
    ['a plain name', 'letter.rtf'],
    ['a name with a slash', 'letters/letter.rtf'],
    ['a name that is only dots', '..'],
    ['a name with a NUL byte', 'let\0ter.rtf'],
    ['a name too long for the filesystem', `${'a'.repeat(300)}.rtf`],
    ['no name', undefined],
  ])('still converts %s', async (_label, filename) => {
    const result = await extractAttachmentText(rtf, 'application/rtf', filename);

    expect(result.text).toBe('hello');
  });
});
