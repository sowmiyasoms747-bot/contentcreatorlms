import { demoConfig } from '@/config';
import type { MediaType } from '@/types';

export const MAX_UPLOAD_MB = demoConfig.maxUploadMb;

export const EXT_TO_TYPE: Record<string, MediaType> = {
  mp4: 'video', mov: 'video', webm: 'video',
  png: 'image', jpg: 'image', jpeg: 'image', svg: 'image', gif: 'image', webp: 'image',
  pdf: 'pdf',
  ppt: 'ppt', pptx: 'ppt',
  doc: 'word', docx: 'word',
  zip: 'scorm',
  mp3: 'audio', wav: 'audio', m4a: 'audio',
};

export const MEDIA_TYPE_LABEL: Record<MediaType, string> = {
  video: 'Video', image: 'Image', pdf: 'PDF', ppt: 'PPT', word: 'Word', scorm: 'SCORM', audio: 'Audio',
};

export function fileExt(name: string): string {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i + 1).toLowerCase() : '';
}

export function mediaTypeOf(name: string): MediaType | undefined {
  return EXT_TO_TYPE[fileExt(name)];
}

/** Returns an error message or null. */
export function validateFile(file: { name: string; size: number }, allowed: MediaType[], maxMb = MAX_UPLOAD_MB): string | null {
  const t = mediaTypeOf(file.name);
  if (!t || !allowed.includes(t)) {
    return `${file.name}: file type not allowed. Use ${allowed.map((a) => MEDIA_TYPE_LABEL[a]).join(', ')}.`;
  }
  if (file.size > maxMb * 1024 * 1024) return `${file.name}: larger than ${maxMb} MB.`;
  return null;
}
