export async function persistPhoto(uri: string): Promise<string> {
  if (!/^(blob:|data:image\/)/.test(uri))
    throw new Error('Pilih ulang foto melalui browser ini.');
  const response = await fetch(uri);
  const blob = await response.blob();
  if (!blob.type.startsWith('image/')) throw new Error('Pilih berkas gambar.');
  if (blob.size > 5 * 1024 * 1024)
    throw new Error('Ukuran foto maksimal 5 MB.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Foto tidak dapat dibaca.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}
export async function removePhoto(_uri: string) {
  /* Data URLs are removed with their report. */
}
