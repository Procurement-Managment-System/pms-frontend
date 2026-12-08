export function supplierFileFormat(name: string, mimeType = ''): 'pdf' | 'excel' | 'word' | 'image' | 'powerpoint' | 'archive' | 'other' {
  const extension = name.split('.').pop()?.toLowerCase() ?? '';
  if (mimeType === 'application/pdf' || extension === 'pdf') return 'pdf';
  if (/spreadsheet|excel|csv|tab-separated/.test(mimeType) || ['xls', 'xlsx', 'csv', 'tsv'].includes(extension)) return 'excel';
  if (/wordprocessing|msword/.test(mimeType) || ['doc', 'docx'].includes(extension)) return 'word';
  if (mimeType.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'].includes(extension)) return 'image';
  if (/presentation/.test(mimeType) || ['ppt', 'pptx'].includes(extension)) return 'powerpoint';
  if (/zip/.test(mimeType) || ['zip', 'rar', '7z'].includes(extension)) return 'archive';
  return 'other';
}
