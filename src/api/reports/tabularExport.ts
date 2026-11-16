import { jsPDF } from 'jspdf';

export type ExportCell = unknown;

function text(value: unknown) {
  if (value == null || value === '') return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function escapeXml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Download an Excel-readable SpreadsheetML workbook. */
export function downloadExcel(name: string, columns: string[], rows: ExportCell[][]) {
  const table = [columns, ...rows].map((row) => `<Row>${row.map((value) => {
    const raw = text(value);
    const numeric = raw !== '' && /^-?(?:\d+\.?\d*|\.\d+)$/.test(raw);
    return `<Cell><Data ss:Type="${numeric ? 'Number' : 'String'}">${escapeXml(raw)}</Data></Cell>`;
  }).join('')}</Row>`).join('');
  const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Report"><Table>${table}</Table></Worksheet></Workbook>`;
  saveBlob(new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' }), `${name.replace(/\.(csv|xlsx?)$/i, '')}.xls`);
}

export function downloadCsv(name: string, columns: string[], rows: ExportCell[][]) {
  const csv = [columns, ...rows]
    .map((row) =>
      row
        .map((value) => `"${text(value).replaceAll('"', '""')}"`)
        .join(','),
    )
    .join('\r\n');
  saveBlob(
    new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }),
    `${name.replace(/\.(csv|xlsx?)$/i, '')}.csv`,
  );
}

export function downloadPdf(name: string, title: string, columns: string[], rows: ExportCell[][]) {
  const landscape = columns.length > 5;
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const margin = 36;
  const width = doc.internal.pageSize.getWidth() - margin * 2;
  const height = doc.internal.pageSize.getHeight();
  const colWidth = width / Math.max(columns.length, 1);
  let y = 46;
  const header = () => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(title, margin, y);
    y += 26;
    doc.setFillColor(36, 73, 120);
    doc.rect(margin, y - 12, width, 22, 'F');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    columns.forEach((column, i) => doc.text(doc.splitTextToSize(column.replaceAll('_', ' '), colWidth - 8).slice(0, 2), margin + i * colWidth + 4, y));
    doc.setTextColor(35, 45, 60);
    y += 20;
  };
  header();
  rows.forEach((row, index) => {
    const cells = columns.map((_, i) => doc.splitTextToSize(text(row[i]), Math.max(16, colWidth - 8)).slice(0, 3));
    const rowHeight = Math.max(20, ...cells.map((cell) => cell.length * 9 + 8));
    if (y + rowHeight > height - 30) { doc.addPage(); y = 46; header(); }
    if (index % 2) { doc.setFillColor(245, 247, 250); doc.rect(margin, y - 10, width, rowHeight, 'F'); }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
    cells.forEach((cell, i) => doc.text(cell, margin + i * colWidth + 4, y));
    y += rowHeight;
  });
  doc.save(`${name.replace(/\.(csv|xlsx?)$/i, '')}.pdf`);
}
