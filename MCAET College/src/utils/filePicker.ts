import { isErrorWithCode, errorCodes, pick, types } from '@react-native-documents/picker';
import { launchImageLibrary } from 'react-native-image-picker';

export interface PickedFile {
  uri: string;
  name: string;
  type: string;
  size?: number;
  webFile?: any;
}

export async function pickPhotoFile(): Promise<PickedFile | null> {
  const res = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 });
  if (res.didCancel || res.errorCode) {
    return null;
  }
  const asset = res.assets?.[0];
  if (!asset?.uri) {
    return null;
  }
  return {
    uri: asset.uri,
    name: asset.fileName || 'photo.jpg',
    type: asset.type || 'image/jpeg',
    size: asset.fileSize,
  };
}

export async function pickDocumentFile(): Promise<PickedFile | null> {
  try {
    const [file] = await pick({ type: [types.pdf, types.images] });
    if (!file?.uri) {
      return null;
    }
    return {
      uri: file.uri,
      name: file.name || 'document.pdf',
      type: file.type || 'application/pdf',
      size: file.size ?? undefined,
    };
  } catch (err: any) {
    if (
      (isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED) ||
      err?.code === 'OPERATION_CANCELED'
    ) {
      return null;
    }
    throw err;
  }
}
