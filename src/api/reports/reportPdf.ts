import { jsPDF } from 'jspdf';
import type { ReportRun } from './reports.ts';

const ink = [31, 54, 48] as const;
const green = [34, 104, 77] as const;
const paleGreen = [235, 244, 239] as const;
const muted = [102, 116, 109] as const;

function printable(value: unknown) {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function prettyLabel(value: string) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function dateLabel(value: string) {
  if (!value) return '';
  const date = new Date(`${value.slice(0, 10)}T12:00:00+03:00`);
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Kampala',
  }).format(date);
}

export function downloadReportPdf(report: ReportRun) {
  const landscape = report.columns.length > 6;
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 38;
  const contentWidth = pageWidth - margin * 2;
  const filters = Object.entries(report.filters ?? {}).filter(([key, value]) => key !== 'report_type' && Boolean(value));
  const generated = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kampala',
  }).format(new Date(report.generated_at));

  const drawHeader = (continued = false) => {
    doc.setFillColor(...green);
    doc.rect(0, 0, pageWidth, 9, 'F');
    doc.setTextColor(...green);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('GREENHILL  /  PROCUREMENT MANAGEMENT', margin, 34);
    doc.setTextColor(...ink);
    doc.setFontSize(continued ? 14 : 22);
    doc.text(continued ? `${report.title} (continued)` : report.title, margin, continued ? 61 : 76);
    doc.setTextColor(...muted);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    if (continued) return 78;
    doc.text(`Generated ${generated} EAT`, margin, 96);
    doc.text(`${report.record_count.toLocaleString()} records`, pageWidth - margin, 96, { align: 'right' });
    let y = 118;
    if (filters.length) {
      const filterText = filters.map(([key, value]) => `${prettyLabel(key)}: ${key.startsWith('date_') ? dateLabel(String(value)) : value}`).join('   ·   ');
      const lines = doc.splitTextToSize(filterText, contentWidth);
      doc.setFillColor(...paleGreen);
      doc.roundedRect(margin, y - 12, contentWidth, Math.max(27, lines.length * 12 + 14), 5, 5, 'F');
      doc.setTextColor(...ink);
      doc.text(lines, margin + 10, y + 1);
      y += Math.max(34, lines.length * 12 + 18);
    }
    if (report.is_truncated) {
      doc.setTextColor(154, 95, 20);
      doc.setFont('helvetica', 'bold');
      doc.text('Note: this snapshot reached the 10,000 row limit. Narrow the date range for a complete report.', margin, y);
      y += 18;
    }
    return y;
  };

  const drawFooter = () => {
    doc.setDrawColor(220, 227, 223);
    doc.line(margin, pageHeight - 28, pageWidth - margin, pageHeight - 28);
    doc.setTextColor(...muted);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('GreenHill PMS  ·  Confidential', margin, pageHeight - 14);
    doc.text(`Page ${doc.getNumberOfPages()}`, pageWidth - margin, pageHeight - 14, { align: 'right' });
  };

  let y = drawHeader();
  const columns = report.columns.length ? report.columns : ['message'];
  const colWidth = contentWidth / columns.length;
  const cellPadding = 5;
  const fontSize = landscape ? 7.5 : 8;
  const lineHeight = fontSize + 2;

  const drawTableHeader = () => {
    doc.setFillColor(...green);
    doc.rect(margin, y, contentWidth, 23, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(fontSize);
    doc.setTextColor(255, 255, 255);
    columns.forEach((column, index) => {
      const x = margin + index * colWidth;
      doc.text(doc.splitTextToSize(prettyLabel(column), colWidth - cellPadding * 2).slice(0, 2), x + cellPadding, y + 10);
    });
    y += 23;
  };
  drawTableHeader();

  const rows = report.results.length ? report.results : [{ message: 'No records matched the selected filters.' }];
  rows.forEach((row, rowIndex) => {
    const cells = columns.map((column) => {
      const text = doc.splitTextToSize(printable(row[column]), Math.max(16, colWidth - cellPadding * 2));
      return text.slice(0, Math.max(1, Math.floor((pageHeight - 100) / lineHeight)));
    });
    const rowHeight = Math.max(22, ...cells.map((cell) => cell.length * lineHeight + cellPadding * 2));
    if (y + rowHeight > pageHeight - 42) {
      drawFooter();
      doc.addPage();
      y = drawHeader(true);
      drawTableHeader();
    }
    if (rowIndex % 2 === 1) {
      doc.setFillColor(247, 249, 248);
      doc.rect(margin, y, contentWidth, rowHeight, 'F');
    }
    doc.setDrawColor(230, 235, 232);
    doc.line(margin, y + rowHeight, pageWidth - margin, y + rowHeight);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...ink);
    cells.forEach((cell, index) => doc.text(cell, margin + index * colWidth + cellPadding, y + cellPadding + fontSize));
    y += rowHeight;
  });

  drawFooter();
  doc.save(`${report.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${report.id}.pdf`);
}
