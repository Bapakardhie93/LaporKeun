import { Directory, File, Paths } from 'expo-file-system';

function directory() {
  return new Directory(Paths.document, 'report-photos');
}
export async function persistPhoto(uri: string): Promise<string> {
  const folder = directory();
  const source = new File(uri);
  if (!source.exists)
    throw new Error('Foto tidak ditemukan. Pilih foto kembali.');
  if (source.size > 5 * 1024 * 1024)
    throw new Error('Ukuran foto maksimal 5 MB.');
  if (uri.startsWith(`${folder.uri.replace(/\/$/, '')}/`)) return uri;
  folder.create({ idempotent: true, intermediates: true });
  const extension = /\.(jpe?g|png|webp|heic|avif)$/i.exec(uri)?.[1] ?? 'jpg';
  const target = new File(
    folder,
    `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`,
  );
  try {
    await source.copy(target);
    return target.uri;
  } catch (error) {
    if (target.exists) target.delete();
    throw error;
  }
}
export async function removePhoto(uri: string) {
  if (!uri.startsWith(`${directory().uri.replace(/\/$/, '')}/`)) return;
  const file = new File(uri);
  if (file.exists) file.delete();
}
