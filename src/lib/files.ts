import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNative } from './platform';

/**
 * Saves a text file. On Android the file is written to the app's private cache
 * (no storage permission needed) and the system share sheet lets the user save
 * it to Files, Google Drive, email, etc. In a browser it downloads directly.
 */
export async function exportTextFile(filename: string, content: string, mime: string): Promise<'shared' | 'downloaded'> {
  if (isNative()) {
    const res = await Filesystem.writeFile({ path: filename, data: content, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try {
      await Share.share({ title: filename, files: [res.uri], dialogTitle: 'Save or share your file' });
    } catch (e) {
      // The user closing the share sheet is not an error.
      const msg = String((e as Error)?.message ?? e);
      if (!/cancel/i.test(msg)) throw e;
    }
    return 'shared';
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'downloaded';
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ''));
    r.onerror = () => reject(r.error ?? new Error('Could not read the file.'));
    r.readAsText(file);
  });
}
