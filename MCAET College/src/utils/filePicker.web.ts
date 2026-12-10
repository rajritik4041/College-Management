/// <reference lib="dom" />
export interface PickedFile {
  uri: string;
  name: string;
  type: string;
  size?: number;
  webFile?: File;
}

function openBrowserFileDialog(accept: string): Promise<PickedFile | null> {
  return new Promise(resolve => {
    let settled = false;
    const finish = (val: PickedFile | null) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.addEventListener('cancel', () => finish(null));
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        finish(null);
        return;
      }
      finish({
        uri: URL.createObjectURL(file),
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        webFile: file,
      });
    };
    input.click();
  });
}

export async function pickPhotoFile(): Promise<PickedFile | null> {
  return openBrowserFileDialog('image/jpeg,image/png');
}

export async function pickDocumentFile(): Promise<PickedFile | null> {
  return openBrowserFileDialog('application/pdf,image/jpeg,image/png');
}
