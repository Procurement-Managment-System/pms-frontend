import { useEffect, useState } from 'react';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';

type PreviewProps = {
  file: Blob | null;
  url: string | null;
  name: string;
  zoom: number;
  onZoom: (zoom: number) => void;
  page: number;
  onPage: (page: number) => void;
};

type Sheet = { name: string; rows: string[][] };
type WordBlock = { kind: 'paragraph' | 'table'; text?: string; style?: string; rows?: string[][] };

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

function xmlDocument(source: string) {
  const parsed = new DOMParser().parseFromString(source, 'application/xml');
  if (parsed.querySelector('parsererror')) throw new Error('This file contains invalid document data.');
  return parsed;
}

async function unzip(blob: Blob): Promise<Map<string, Uint8Array>> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65_557); offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) { eocd = offset; break; }
  }
  if (eocd < 0) throw new Error('This spreadsheet or Word file is not a supported Office Open XML file.');
  const count = view.getUint16(eocd + 10, true);
  let cursor = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const entries = new Map<string, Uint8Array>();
  for (let index = 0; index < count; index += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break;
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const entryName = decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength));
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.slice(start, start + compressedSize);
    let content: Uint8Array;
    if (method === 0) content = compressed;
    else if (method === 8 && 'DecompressionStream' in window) {
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat));
      content = new Uint8Array(await new Response(stream).arrayBuffer());
    } else throw new Error('This browser cannot open this compressed office document.');
    entries.set(entryName, content);
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

async function parseSpreadsheet(file: Blob, name: string): Promise<Sheet[]> {
  const extension = name.split('.').pop()?.toLowerCase();
  if (extension === 'csv' || extension === 'tsv') {
    const text = await file.text();
    const delimiter = extension === 'tsv' ? '\t' : ',';
    const rows = text.split(/\r?\n/).filter(Boolean).map((line) => {
      const cells: string[] = [];
      let value = '';
      let quoted = false;
      for (let index = 0; index < line.length; index += 1) {
        const char = line[index]!;
        if (char === '"' && line[index + 1] === '"' && quoted) { value += '"'; index += 1; }
        else if (char === '"') quoted = !quoted;
        else if (char === delimiter && !quoted) { cells.push(value); value = ''; }
        else value += char;
      }
      cells.push(value);
      return cells;
    });
    return [{ name: 'Sheet 1', rows }];
  }
  const files = await unzip(file);
  const decode = (path: string) => { const data = files.get(path); return data ? new TextDecoder().decode(data) : ''; };
  const sharedStrings = decode('xl/sharedStrings.xml');
  const strings = sharedStrings ? [...xmlDocument(sharedStrings).getElementsByTagName('si')].map((item) => [...item.getElementsByTagNameNS('*', 't')].map((node) => node.textContent ?? '').join('')) : [];
  const workbookText = decode('xl/workbook.xml');
  const relationshipsText = decode('xl/_rels/workbook.xml.rels');
  let sheetRefs: { name: string; target: string }[] = [];
  if (workbookText && relationshipsText) {
    const workbook = xmlDocument(workbookText);
    const relationships = xmlDocument(relationshipsText);
    const targets = new Map([...relationships.getElementsByTagName('Relationship')].map((relation) => [relation.getAttribute('Id') ?? '', relation.getAttribute('Target') ?? '']));
    sheetRefs = [...workbook.getElementsByTagName('sheet')].map((sheet) => ({ name: sheet.getAttribute('name') ?? 'Sheet', target: targets.get(sheet.getAttribute('r:id') ?? '') ?? '' })).filter((sheet) => sheet.target);
  }
  if (!sheetRefs.length) sheetRefs = [...files.keys()].filter((path) => /^xl\/worksheets\/sheet\d+\.xml$/.test(path)).map((path, index) => ({ name: `Sheet ${index + 1}`, target: path.replace(/^xl\//, '') }));
  const columnIndex = (reference: string) => [...(reference.match(/^[A-Z]+/i)?.[0] ?? 'A')].reduce((number, char) => number * 26 + char.toUpperCase().charCodeAt(0) - 64, 0) - 1;
  return Promise.all(sheetRefs.map(async (sheetRef) => {
    let path = sheetRef.target.startsWith('/') ? sheetRef.target.slice(1) : `xl/${sheetRef.target.replace(/^\.\//, '')}`;
    path = path.replace(/^xl\/\.\.\//, '');
    const source = decode(path);
    const rows: string[][] = [];
    if (source) {
      const sheet = xmlDocument(source);
      for (const row of [...sheet.getElementsByTagName('row')]) {
        const values: string[] = [];
        for (const cell of [...row.getElementsByTagName('c')]) {
          const col = columnIndex(cell.getAttribute('r') ?? 'A');
          const cellType = cell.getAttribute('t');
          const valueNode = cell.getElementsByTagName('v')[0];
          let value = valueNode?.textContent ?? '';
          if (cellType === 's') value = strings[Number(value)] ?? value;
          else if (cellType === 'inlineStr') value = [...cell.getElementsByTagNameNS('*', 't')].map((node) => node.textContent ?? '').join('');
          values[col] = value;
        }
        rows.push(values);
      }
    }
    return { name: sheetRef.name, rows };
  }));
}

async function parseWord(file: Blob): Promise<WordBlock[]> {
  const files = await unzip(file);
  const source = files.get('word/document.xml');
  if (!source) throw new Error('The Word document content was not found.');
  const document = xmlDocument(new TextDecoder().decode(source));
  const body = document.getElementsByTagNameNS('*', 'body')[0];
  if (!body) return [];
  return [...body.children].flatMap((element): WordBlock[] => {
    const localName = element.localName;
    if (localName === 'p') {
      const text = [...element.getElementsByTagNameNS('*', 't')].map((node) => node.textContent ?? '').join('');
      const style = element.getElementsByTagNameNS('*', 'pStyle')[0]?.getAttribute('val') ?? '';
      return text ? [{ kind: 'paragraph', text, style }] : [];
    }
    if (localName === 'tbl') {
      const rows = [...element.getElementsByTagNameNS('*', 'tr')].map((row) => [...row.children].filter((cell) => cell.localName === 'tc').map((cell) => [...cell.getElementsByTagNameNS('*', 't')].map((node) => node.textContent ?? '').join('')));
      return [{ kind: 'table', rows }];
    }
    return [];
  });
}

function useSpreadsheet(file: Blob | null, name: string, enabled: boolean) {
  const [result, setResult] = useState<{ key: string; sheets?: Sheet[]; error?: string } | null>(null);
  const key = `${name}:${file?.size ?? 0}:${enabled}`;
  useEffect(() => {
    if (!file || !enabled) return;
    let active = true;
    void parseSpreadsheet(file, name).then((sheets) => { if (active) setResult({ key, sheets }); }).catch((reason: unknown) => { if (active) setResult({ key, error: reason instanceof Error ? reason.message : 'This spreadsheet could not be opened.' }); });
    return () => { active = false; };
  }, [file, name, enabled, key]);
  return result?.key === key ? result : null;
}

export function SupplierFilePreview({ file, url, name, zoom, onZoom, page, onPage }: PreviewProps) {
  const format = supplierFileFormat(name, file?.type ?? '');
  const spreadsheet = useSpreadsheet(file, name, format === 'excel');
  const [sheetIndex, setSheetIndex] = useState(0);
  const [word, setWord] = useState<{ key: string; blocks?: WordBlock[]; error?: string } | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const [imageZoom, setImageZoom] = useState(1);
  const [imageDownloadUrl, setImageDownloadUrl] = useState<string | null>(null);
  const key = `${name}:${file?.size ?? 0}`;
  const currentWord = word?.key === key ? word : null;

  useEffect(() => {
    let active = true;
    if (format === 'word' && file && name.toLowerCase().endsWith('.docx')) {
      void parseWord(file).then((blocks) => { if (active) setWord({ key, blocks }); }).catch((reason: unknown) => { if (active) setWord({ key, error: reason instanceof Error ? reason.message : 'This Word document could not be opened.' }); });
    }
    if (format === 'pdf' && file) {
      void file.arrayBuffer().then((buffer) => { if (!active) return; const source = new TextDecoder('latin1').decode(buffer); const count = source.match(/\/Type\s*\/Page\b/g)?.length ?? 1; setPageCount(Math.max(1, count)); });
    }
    return () => { active = false; };
  }, [file, format, key, name]);
  useEffect(() => { setSheetIndex(0); onPage(1); setImageZoom(1); }, [key, onPage]);
  useEffect(() => {
    if (!file || format !== 'image') { setImageDownloadUrl(null); return; }
    const objectUrl = URL.createObjectURL(file);
    setImageDownloadUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file, format]);

  if (!file || !url) return <div className="supplier-real-preview-note">Select a stored document or choose a local file to preview.</div>;
  if (format === 'pdf') return <div className="supplier-real-file-preview supplier-real-pdf"><div className="supplier-real-preview-toolbar"><span>Page {page} of {pageCount}</span><button type="button" aria-label="Previous PDF page" disabled={page <= 1} onClick={() => onPage(Math.max(1, page - 1))}><LuChevronLeft/></button><button type="button" aria-label="Next PDF page" disabled={page >= pageCount} onClick={() => onPage(Math.min(pageCount, page + 1))}><LuChevronRight/></button><button type="button" aria-label="Zoom out" onClick={() => onZoom(Math.max(50, zoom - 10))}>−</button><span>{zoom}%</span><button type="button" aria-label="Zoom in" onClick={() => onZoom(Math.min(160, zoom + 10))}>+</button><button type="button" aria-label="Fit document" onClick={() => onZoom(100)}>Fit</button><a href={url} download={name}>Download</a></div><iframe title={`PDF preview: ${name}`} src={`${url}#page=${page}&zoom=${zoom}`} /></div>;
  if (format === 'image') return <div className="supplier-real-file-preview supplier-real-image"><div className="supplier-real-preview-toolbar"><button type="button" onClick={() => setImageZoom((value) => Math.max(.5, value - .1))}>−</button><span>{Math.round(imageZoom * 100)}%</span><button type="button" onClick={() => setImageZoom((value) => Math.min(2, value + .1))}>+</button><button type="button" onClick={() => setImageZoom(1)}>Fit</button><a href={imageDownloadUrl ?? url} download={name}>Download</a></div><div><img src={url} alt={name} style={{ transform: `scale(${imageZoom})` }}/></div></div>;
  if (format === 'excel') {
    if (spreadsheet?.error) return <div className="supplier-real-preview-note" role="alert">{spreadsheet.error}</div>;
    if (!spreadsheet?.sheets) return <div className="supplier-real-preview-note" role="status">Reading workbook…</div>;
    const sheets = spreadsheet.sheets;
    const selected = sheets[Math.min(sheetIndex, Math.max(0, sheets.length - 1))];
    const rows = selected?.rows ?? [];
    const columns = rows.reduce((widest, row) => Math.max(widest, row.length), 0);
    const letter = (index: number) => {
      let value = index + 1;
      let label = '';
      while (value > 0) { value -= 1; label = String.fromCharCode(65 + value % 26) + label; value = Math.floor(value / 26); }
      return label;
    };
    return <div className="supplier-real-file-preview supplier-real-sheet"><div className="supplier-real-preview-toolbar"><span>{name}</span><button type="button" aria-label="Zoom out" onClick={() => onZoom(Math.max(50, zoom - 10))}>−</button><span>{zoom}%</span><button type="button" aria-label="Zoom in" onClick={() => onZoom(Math.min(160, zoom + 10))}>+</button><button type="button" aria-label="Fit spreadsheet" onClick={() => onZoom(100)}>Fit</button><a href={url} download={name}>Download original</a></div><div className="supplier-sheet-stage"><article className="supplier-sheet-paper" style={{ zoom: zoom / 100 }}><header><strong>{name.replace(/\.[^.]+$/, '').replaceAll('_', ' ')}</strong><small>{rows.length > 1 ? `${rows.length - 1} records · ${selected?.name ?? 'Worksheet'}` : selected?.name ?? 'Worksheet'}</small></header><div className="supplier-sheet-scroll"><table aria-label={`${selected?.name ?? 'Worksheet'} spreadsheet preview`}><thead><tr><th aria-label="Row number"></th>{Array.from({ length: columns }, (_, column) => <th key={column}>{letter(column)}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}><th scope="row">{rowIndex + 1}</th>{Array.from({ length: columns }, (_, column) => <td key={column} className={rowIndex === 0 ? 'supplier-sheet-heading-cell' : ''}>{row[column] ?? ''}</td>)}</tr>)}</tbody></table>{rows.length === 0 && <p className="supplier-sheet-empty">This worksheet has no rows to display.</p>}</div></article></div>{sheets.length > 1 && <nav className="supplier-sheet-tabs" aria-label="Worksheets">{sheets.map((sheet, index) => <button type="button" key={`${sheet.name}-${index}`} className={sheetIndex === index ? 'active' : ''} onClick={() => setSheetIndex(index)}>{sheet.name}</button>)}</nav>}</div>;
  }
  if (format === 'word') {
    if (!name.toLowerCase().endsWith('.docx')) return <div className="supplier-real-preview-note">This Word format cannot be previewed in the browser. Download the original file to view it.</div>;
    if (currentWord?.error) return <div className="supplier-real-preview-note" role="alert">{currentWord.error}</div>;
    if (!currentWord?.blocks) return <div className="supplier-real-preview-note" role="status">Reading document…</div>;
    return <div className="supplier-real-file-preview supplier-real-word"><div className="supplier-real-preview-toolbar"><span>Word document</span><button type="button" onClick={() => onZoom(Math.max(50, zoom - 10))}>−</button><span>{zoom}%</span><button type="button" onClick={() => onZoom(Math.min(160, zoom + 10))}>+</button><button type="button" onClick={() => onZoom(100)}>Fit</button><a href={url} download={name}>Download original</a></div><article style={{ fontSize: `${zoom}%` }}>{currentWord.blocks.map((block, index) => block.kind === 'table' ? <table key={index}><tbody>{block.rows?.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table> : <p key={index} className={/heading/i.test(block.style ?? '') ? 'word-heading' : ''}>{block.text}</p>)}</article></div>;
  }
  return <div className="supplier-real-preview-note">This file type has no in-browser preview. <a href={url} download={name}>Download the original file</a>.</div>;
}
