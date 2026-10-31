export function sequentialRecordCode(prefix: string, sequence: number) {
  return `${prefix}-${String(sequence).padStart(3, '0')}`;
}

export function nextRecordCode(
  prefix: string,
  existingCodes: Array<string | undefined>,
  recordCount = existingCodes.length,
) {
  const pattern = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  const highest = existingCodes.reduce((max, code) => {
    const match = code?.match(pattern);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return sequentialRecordCode(prefix, Math.max(highest, recordCount) + 1);
}

export function requestCode(id: number) {
  return `REQ-${String(id).padStart(4, '0')}`;
}
