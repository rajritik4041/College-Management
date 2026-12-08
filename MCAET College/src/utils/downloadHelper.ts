import { Platform } from 'react-native';

export function triggerBinaryFileDownload(
  data: ArrayBuffer | string | Uint8Array,
  contentType: string,
  filename: string,
): boolean {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof Blob !== 'undefined') {
    const parts: BlobPart[] = [data as BlobPart];
    const blob = new Blob(parts, { type: contentType });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    return true;
  }
  return false;
}
