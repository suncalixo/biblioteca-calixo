/**
 * Generador Oficial de Reportes en el Navegador — Biblioteca Calixo (Saber de Alejandría)
 * Genera descargas reales y nativas en formatos:
 *   1. PDF (.pdf) — Documento tabular multipágina con diseño editorial e indicadores en Lempiras (Lps.)
 *   2. Excel (.xlsx) — Libro OpenXML real con múltiples hojas, bordes, formato moneda y columnas autoajustadas
 *   3. Word (.docx) — Documento OpenXML real con membrete formal, resumen ejecutivo y tablas con bordes
 */

// ============================================================================
// UTILIDADES DE FORMATO Y CODIFICACIÓN
// ============================================================================
function formatLps(amount) {
  const num = Number(amount || 0);
  return `Lps. ${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function getFormattedDateTime() {
  const now = new Date();
  return now.toLocaleString('es-HN', {
    year: 'numeric',
    month: 'long',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toAsciiPdf(str) {
  // Normaliza caracteres acentuados a WinAnsi / Latin-1 seguro para fuentes estándar PDF Type1
  return String(str ?? '')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/“|”/g, '"')
    .replace(/‘|’/g, "'")
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function escapePdfText(str) {
  const clean = toAsciiPdf(str);
  let out = '';
  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    const ch = clean[i];
    if (ch === '\\' || ch === '(' || ch === ')') {
      out += '\\' + ch;
    } else if (code >= 32 && code <= 126) {
      out += ch;
    } else if (code >= 160 && code <= 255) {
      out += '\\' + code.toString(8).padStart(3, '0');
    }
  }
  return out;
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ============================================================================
// EMPAQUETADOR ZIP NATIVO (PARA OPENXML .XLSX Y .DOCX REALES)
// ============================================================================
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipArchive(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = typeof file.content === 'string' ? encoder.encode(file.content) : file.content;
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Signature
    lv.setUint16(4, 20, true);         // Version needed
    lv.setUint16(6, 0x0800, true);     // UTF-8 flag
    lv.setUint16(8, 0, true);          // Compression: Stored (0)
    lv.setUint16(10, 0, true);         // Mod time
    lv.setUint16(12, 0x5821, true);    // Mod date
    lv.setUint32(14, crc, true);       // CRC32
    lv.setUint32(18, size, true);      // Compressed size
    lv.setUint32(22, size, true);      // Uncompressed size
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);         // Extra length
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central Directory Header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5821, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + size;
  }

  let centralSize = 0;
  for (const c of centralParts) centralSize += c.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], {
    type: 'application/octet-stream'
  });
}

// ============================================================================
// 1. GENERADOR REAL DE EXCEL (.XLSX) — OPENXML CON HOJAS, BORDES Y AUTOAJUSTE
// ============================================================================
function colLetter(colIdx) {
  let s = '';
  let n = colIdx + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function buildWorksheetXml(title, subtitle, generatedAt, headers, rows) {
  // Calcular ancho automático por columna
  const colWidths = headers.map((h, idx) => {
    let maxLen = String(h).length + 4;
    for (const r of rows) {
      const val = r[idx];
      const text = typeof val === 'object' && val !== null ? String(val.text ?? '') : String(val ?? '');
      if (text.length + 4 > maxLen) maxLen = text.length + 4;
    }
    return Math.min(48, Math.max(14, maxLen));
  });

  const lastCol = colLetter(headers.length - 1);
  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  let sheetRowsXml = '';

  // Fila 1: Membrete Principal
  sheetRowsXml += `<row r="1" ht="26" customHeight="1">
    <c r="A1" s="1" t="inlineStr"><is><t>${escapeXml('BIBLIOTECA CALIXO — SABER DE ALEJANDRÍA')}</t></is></c>
    ${headers.slice(1).map((_, i) => `<c r="${colLetter(i + 1)}1" s="1"/>`).join('')}
  </row>`;

  // Fila 2: Título del Reporte y Fecha/Hora
  sheetRowsXml += `<row r="2" ht="20" customHeight="1">
    <c r="A2" s="2" t="inlineStr"><is><t>${escapeXml(`${title} | ${subtitle} | Generado: ${generatedAt}`)}</t></is></c>
    ${headers.slice(1).map((_, i) => `<c r="${colLetter(i + 1)}2" s="2"/>`).join('')}
  </row>`;

  // Fila 3: Separador vacío
  sheetRowsXml += `<row r="3" ht="10"/>`;

  // Fila 4: Encabezados de Tabla
  sheetRowsXml += `<row r="4" ht="22" customHeight="1">
    ${headers
      .map(
        (h, i) =>
          `<c r="${colLetter(i)}4" s="3" t="inlineStr"><is><t>${escapeXml(h)}</t></is></c>`
      )
      .join('')}
  </row>`;

  // Filas de Datos (5 en adelante)
  rows.forEach((row, rIdx) => {
    const rowNum = rIdx + 5;
    const cellsXml = row
      .map((cell, cIdx) => {
        const ref = `${colLetter(cIdx)}${rowNum}`;
        if (typeof cell === 'number' && !Number.isNaN(cell)) {
          return `<c r="${ref}" s="4"><v>${cell}</v></c>`;
        }
        if (typeof cell === 'object' && cell !== null && cell.type === 'currency') {
          return `<c r="${ref}" s="5"><v>${Number(cell.value || 0).toFixed(2)}</v></c>`;
        }
        return `<c r="${ref}" s="4" t="inlineStr"><is><t>${escapeXml(cell ?? '')}</t></is></c>`;
      })
      .join('');
    sheetRowsXml += `<row r="${rowNum}" ht="19" customHeight="1">${cellsXml}</row>`;
  });

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml}</cols>
  <sheetData>${sheetRowsXml}</sheetData>
  <mergeCells count="2">
    <mergeCell ref="A1:${lastCol}1"/>
    <mergeCell ref="A2:${lastCol}2"/>
  </mergeCells>
</worksheet>`;
}

export function generateExcelReport({ libros = [], prestamos = [], ventas = [], stats = {} }) {
  const generatedAt = getFormattedDateTime();

  const totalStock = libros.reduce((acc, l) => acc + Number(l.stock || 0), 0);
  const prestamosActivos = prestamos.filter(p => (p.estado || '').toLowerCase() !== 'devuelto');
  const totalVentasLps = ventas.reduce((acc, v) => acc + Number(v.total || 0), 0) || Number(stats.total_ingresos_ventas || 0);

  // Hoja 1: Catálogo e Inventario
  const sheet1Headers = ['ISBN', 'Título de la Obra', 'Autor', 'Género Literario', 'Stock Disp.', 'Estado', 'Precio Venta (Lps.)', 'Tarifa Préstamo (Lps.)'];
  const sheet1Rows = libros.map(l => {
    const stock = Number(l.stock || 0);
    return [
      l.isbn || '',
      l.titulo || '',
      l.autor || '',
      l.genero || 'General',
      stock,
      stock > 0 ? 'Disponible' : 'Agotado',
      { type: 'currency', value: Number(l.precio_venta || 0), text: formatLps(l.precio_venta) },
      { type: 'currency', value: Number(l.precio_prestamo || 0), text: formatLps(l.precio_prestamo) }
    ];
  });

  // Hoja 2: Préstamos y Circulación
  const sheet2Headers = ['ID Préstamo', 'ISBN', 'Obra Literaria', 'Lector / Cliente', 'Fecha Préstamo', 'Vencimiento', 'Estado', 'Tarifa (Lps.)'];
  const sheet2Rows = (prestamos.length > 0 ? prestamos : []).map(p => [
    String(p.id_prestamo || p.id || '—'),
    p.libro_isbn || p.isbn || '—',
    p.libro_titulo || p.titulo || 'Obra del Acervo',
    p.cliente_nombre || p.cliente_id || 'Lector Registrado',
    p.fecha_prestamo || '—',
    p.fecha_devolucion_esperada || p.fecha_vencimiento || '—',
    (p.estado || 'Activo').toUpperCase(),
    { type: 'currency', value: Number(p.tarifa || p.total || 50), text: formatLps(p.tarifa || p.total || 50) }
  ]);

  // Hoja 3: Ventas Fiscales SAR
  const sheet3Headers = ['ID Venta', 'Factura SAR', 'ISBN', 'Obra Vendida', 'Cliente', 'Cant.', 'Subtotal (Lps.)', 'ISV 15% (Lps.)', 'Total (Lps.)'];
  const sheet3Rows = (ventas.length > 0 ? ventas : []).map(v => {
    const total = Number(v.total || 0);
    const subtotal = Number(v.subtotal || total / 1.15);
    const isv = Number(v.impuesto || total - subtotal);
    return [
      String(v.id_venta || v.id || '—'),
      `000-001-01-${String(v.id_venta || 1).padStart(8, '0')}`,
      v.libro_isbn || v.isbn || '—',
      v.libro_titulo || v.titulo || 'Obra Literaria',
      v.cliente_nombre || v.cliente_id || 'Consumidor Final',
      Number(v.cantidad || 1),
      { type: 'currency', value: subtotal, text: formatLps(subtotal) },
      { type: 'currency', value: isv, text: formatLps(isv) },
      { type: 'currency', value: total, text: formatLps(total) }
    ];
  });

  // Hoja 4: Resumen Ejecutivo
  const sheet4Headers = ['Indicador Patrimonial / Operativo', 'Valor Actual', 'Detalle / Moneda'];
  const sheet4Rows = [
    ['Títulos Únicos en Catálogo', libros.length, 'Obras catalogadas en sistema'],
    ['Unidades Físicas Totales (Stock)', totalStock, 'Ejemplares disponibles en sala'],
    ['Préstamos Activos en Circulación', prestamosActivos.length, `${prestamos.length} préstamos históricos totales`],
    ['Transacciones de Venta Registradas', ventas.length, 'Facturación Fiscal SAR (ISV 15%)'],
    ['Ingresos Acumulados por Ventas', { type: 'currency', value: totalVentasLps, text: formatLps(totalVentasLps) }, 'Moneda Oficial: Lempiras (Lps.)']
  ];

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="&quot;Lps. &quot;#,##0.00"/>
  </numFmts>
  <fonts count="4">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FFD4AF37"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF334155"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="5">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E293B"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="6">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center"/>
    </xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center"/>
    </xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment vertical="center"/>
    </xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
  </cellXfs>
</styleSheet>`;

  const files = [
    {
      name: '[Content_Types].xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet4.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`
    },
    {
      name: '_rels/.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
    },
    {
      name: 'xl/workbook.xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Catalogo e Inventario" sheetId="1" r:id="rId1"/>
    <sheet name="Prestamos Activos" sheetId="2" r:id="rId2"/>
    <sheet name="Ventas SAR (Lps)" sheetId="3" r:id="rId3"/>
    <sheet name="Resumen Ejecutivo" sheetId="4" r:id="rId4"/>
  </sheets>
</workbook>`
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/>
  <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
    },
    {
      name: 'xl/styles.xml',
      content: stylesXml
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      content: buildWorksheetXml('REPORTE GENERAL DE CATÁLOGO Y STOCK', `${libros.length} Obras`, generatedAt, sheet1Headers, sheet1Rows)
    },
    {
      name: 'xl/worksheets/sheet2.xml',
      content: buildWorksheetXml('CONTROL DE PRÉSTAMOS Y CIRCULACIÓN', `${prestamos.length} Registros`, generatedAt, sheet2Headers, sheet2Rows)
    },
    {
      name: 'xl/worksheets/sheet3.xml',
      content: buildWorksheetXml('REGISTRO FISCAL DE VENTAS SAR (Lps.)', `${ventas.length} Transacciones`, generatedAt, sheet3Headers, sheet3Rows)
    },
    {
      name: 'xl/worksheets/sheet4.xml',
      content: buildWorksheetXml('BALANCE PATRIMONIAL Y RESUMEN EJECUTIVO', 'Auditoría Oficial', generatedAt, sheet4Headers, sheet4Rows)
    }
  ];

  const zipBlob = buildZipArchive(files);
  const xlsxBlob = new Blob([zipBlob], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  triggerBlobDownload(xlsxBlob, 'Libro_Contable_Biblioteca_Calixo.xlsx');
}

// ============================================================================
// 2. GENERADOR REAL DE WORD (.DOCX) — OPENXML CON TABLAS Y BORDES
// ============================================================================
function buildWordTableXml(headers, rows) {
  const borderTag = `
    <w:tblBorders>
      <w:top w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
      <w:left w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
      <w:bottom w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
      <w:right w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
      <w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
      <w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
    </w:tblBorders>`;

  const headerCells = headers
    .map(
      h => `<w:tc>
        <w:tcPr>
          <w:shd w:val="clear" w:color="auto" w:fill="0F172A"/>
          <w:tcMar>
            <w:top w:w="100" w:type="dxa"/>
            <w:bottom w:w="100" w:type="dxa"/>
            <w:left w:w="120" w:type="dxa"/>
            <w:right w:w="120" w:type="dxa"/>
          </w:tcMar>
        </w:tcPr>
        <w:p>
          <w:r>
            <w:rPr><w:b/><w:color w:val="D4AF37"/><w:sz w:val="18"/></w:rPr>
            <w:t>${escapeXml(h)}</w:t>
          </w:r>
        </w:p>
      </w:tc>`
    )
    .join('');

  const bodyRows = rows
    .map((r, idx) => {
      const fill = idx % 2 === 0 ? 'FFFFFF' : 'F8FAFC';
      const cells = r
        .map(
          c => `<w:tc>
            <w:tcPr>
              <w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>
              <w:tcMar>
                <w:top w:w="80" w:type="dxa"/>
                <w:bottom w:w="80" w:type="dxa"/>
                <w:left w:w="120" w:type="dxa"/>
                <w:right w:w="120" w:type="dxa"/>
              </w:tcMar>
            </w:tcPr>
            <w:p>
              <w:r>
                <w:rPr><w:color w:val="0F172A"/><w:sz w:val="18"/></w:rPr>
                <w:t>${escapeXml(c ?? '')}</w:t>
              </w:r>
            </w:p>
          </w:tc>`
        )
        .join('');
      return `<w:tr>${cells}</w:tr>`;
    })
    .join('');

  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="5000" w:type="pct"/>
      ${borderTag}
    </w:tblPr>
    <w:tr>${headerCells}</w:tr>
    ${bodyRows}
  </w:tbl>`;
}

function buildWordParagraph(text, { bold = false, size = 20, color = '0F172A', align = 'left', spacingAfter = 140 } = {}) {
  return `<w:p>
    <w:pPr>
      <w:jc w:val="${align}"/>
      <w:spacing w:after="${spacingAfter}"/>
    </w:pPr>
    <w:r>
      <w:rPr>
        ${bold ? '<w:b/>' : ''}
        <w:color w:val="${color}"/>
        <w:sz w:val="${size}"/>
      </w:rPr>
      <w:t>${escapeXml(text)}</w:t>
    </w:r>
  </w:p>`;
}

export function generateWordReport({ libros = [], prestamos = [], ventas = [], stats = {} }) {
  const generatedAt = getFormattedDateTime();
  const totalStock = libros.reduce((acc, l) => acc + Number(l.stock || 0), 0);
  const prestamosActivos = prestamos.filter(p => (p.estado || '').toLowerCase() !== 'devuelto');
  const totalVentasLps = ventas.reduce((acc, v) => acc + Number(v.total || 0), 0) || Number(stats.total_ingresos_ventas || 0);

  const summaryTable = buildWordTableXml(
    ['Métrica del Sistema', 'Cantidad / Estado', 'Balance / Observación'],
    [
      ['Catálogo Bibliográfico', `${libros.length} obras registradas`, `${totalStock} ejemplares físicos en stock`],
      ['Préstamos Activos', `${prestamosActivos.length} préstamos vigentes`, `${prestamos.length} préstamos históricos`],
      ['Ventas Fiscales SAR', `${ventas.length} facturas emitidas`, `Arqueo Total: ${formatLps(totalVentasLps)}`]
    ]
  );

  const catalogTable = buildWordTableXml(
    ['ISBN', 'Título de la Obra', 'Autor', 'Género', 'Stock', 'Venta (Lps.)', 'Préstamo (Lps.)'],
    libros.map(l => [
      l.isbn || '',
      l.titulo || '',
      l.autor || '',
      l.genero || '',
      String(l.stock ?? 0),
      formatLps(l.precio_venta),
      formatLps(l.precio_prestamo)
    ])
  );

  const loansTable = buildWordTableXml(
    ['ID', 'Obra Literaria', 'Lector / Cliente', 'Fecha Préstamo', 'Vencimiento', 'Estado'],
    (prestamos.length > 0
      ? prestamos.map(p => [
          String(p.id_prestamo || p.id || '—'),
          p.libro_titulo || p.titulo || p.libro_isbn || 'Obra',
          p.cliente_nombre || p.cliente_id || 'Lector',
          p.fecha_prestamo || '—',
          p.fecha_devolucion_esperada || p.fecha_vencimiento || '—',
          (p.estado || 'Activo').toUpperCase()
        ])
      : [['—', 'Sin préstamos registrados', '—', '—', '—', '—']])
  );

  const salesTable = buildWordTableXml(
    ['Factura SAR', 'Obra Vendida', 'Cliente', 'Cant.', 'Subtotal', 'ISV (15%)', 'Total (Lps.)'],
    (ventas.length > 0
      ? ventas.map(v => {
          const total = Number(v.total || 0);
          const sub = Number(v.subtotal || total / 1.15);
          const isv = Number(v.impuesto || total - sub);
          return [
            `000-001-01-${String(v.id_venta || 1).padStart(8, '0')}`,
            v.libro_titulo || v.titulo || v.libro_isbn || 'Obra',
            v.cliente_nombre || v.cliente_id || 'Cliente',
            String(v.cantidad || 1),
            formatLps(sub),
            formatLps(isv),
            formatLps(total)
          ];
        })
      : [['—', 'Sin ventas registradas', '—', '0', 'Lps. 0.00', 'Lps. 0.00', 'Lps. 0.00']])
  );

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${buildWordParagraph('BIBLIOTECA CALIXO — SABER DE ALEJANDRÍA', { bold: true, size: 32, color: '0F172A', align: 'center', spacingAfter: 60 })}
    ${buildWordParagraph('EXPEDIENTE EJECUTIVO DE AUDITORÍA, INVENTARIO Y ARQUEO FISCAL SAR', { bold: true, size: 22, color: '9A7415', align: 'center', spacingAfter: 80 })}
    ${buildWordParagraph(`Fecha y hora oficial de generación: ${generatedAt}`, { bold: false, size: 18, color: '475569', align: 'center', spacingAfter: 260 })}

    ${buildWordParagraph('1. RESUMEN PATRIMONIAL Y ARQUEO DE CAJA', { bold: true, size: 24, color: '0F172A', spacingAfter: 120 })}
    ${summaryTable}
    ${buildWordParagraph('', { spacingAfter: 200 })}

    ${buildWordParagraph(`2. CATÁLOGO GENERAL DE OBRAS Y STOCK DISPONIBLE (${libros.length} TÍTULOS)`, { bold: true, size: 24, color: '0F172A', spacingAfter: 120 })}
    ${catalogTable}
    ${buildWordParagraph('', { spacingAfter: 200 })}

    ${buildWordParagraph(`3. CONTROL DE PRÉSTAMOS Y CIRCULACIÓN (${prestamos.length} REGISTROS)`, { bold: true, size: 24, color: '0F172A', spacingAfter: 120 })}
    ${loansTable}
    ${buildWordParagraph('', { spacingAfter: 200 })}

    ${buildWordParagraph(`4. REGISTRO DE VENTAS Y FACTURACIÓN SAR (${ventas.length} TRANSACCIONES)`, { bold: true, size: 24, color: '0F172A', spacingAfter: 120 })}
    ${salesTable}

    <w:sectPr>
      <w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>
      <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const files = [
    {
      name: '[Content_Types].xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
    },
    {
      name: '_rels/.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
    },
    {
      name: 'word/document.xml',
      content: documentXml
    }
  ];

  const zipBlob = buildZipArchive(files);
  const docxBlob = new Blob([zipBlob], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
  triggerBlobDownload(docxBlob, 'Reporte_Biblioteca_Calixo.docx');
}

// ============================================================================
// 3. GENERADOR REAL DE PDF (.PDF) — VECTORIAL MULTIPÁGINA CON TABLAS Y BORDES
// ============================================================================
function truncateText(text, maxChars) {
  const s = String(text ?? '');
  if (s.length <= maxChars) return s;
  return s.slice(0, Math.max(0, maxChars - 3)) + '...';
}

export function generatePdfReport({ libros = [], prestamos = [], ventas = [], stats = {} }) {
  const generatedAt = getFormattedDateTime();
  const totalStock = libros.reduce((acc, l) => acc + Number(l.stock || 0), 0);
  const prestamosActivos = prestamos.filter(p => (p.estado || '').toLowerCase() !== 'devuelto');
  const totalVentasLps = ventas.reduce((acc, v) => acc + Number(v.total || 0), 0) || Number(stats.total_ingresos_ventas || 0);

  // Dimensiones A4 Horizontal (Landscape): 842 x 595 pt
  const pageW = 842;
  const pageH = 595;
  const marginX = 36;
  const contentW = pageW - marginX * 2;

  const pages = [];
  let currentCommands = [];
  let cursorY = pageH - 40;

  function startNewPage() {
    if (currentCommands.length > 0) {
      pages.push(currentCommands.join('\n'));
    }
    currentCommands = [];

    // Encabezado Institucional Oscuro (#0F172A) con filete Dorado (#D4AF37)
    currentCommands.push('0.059 0.090 0.165 rg');
    currentCommands.push(`${marginX} ${pageH - 78} ${contentW} 48 re f`);
    currentCommands.push('0.831 0.686 0.216 rg');
    currentCommands.push(`${marginX} ${pageH - 80} ${contentW} 2.5 re f`);

    // Título Principal
    currentCommands.push('BT /F2 14 Tf 0.831 0.686 0.216 rg');
    currentCommands.push(`${marginX + 14} ${pageH - 52} Td (${escapePdfText('BIBLIOTECA CALIXO - SABER DE ALEJANDRIA')}) Tj ET`);

    // Subtítulo y Fecha
    currentCommands.push('BT /F1 8.5 Tf 0.945 0.961 0.976 rg');
    currentCommands.push(`${marginX + 14} ${pageH - 68} Td (${escapePdfText(`DOSSIER OFICIAL DE AUDITORIA, CATALOGO Y FINANZAS SAR  |  Generado: ${generatedAt}`)}) Tj ET`);

    cursorY = pageH - 100;
  }

  function ensureSpace(neededHeight) {
    if (cursorY - neededHeight < 42) {
      startNewPage();
      return true;
    }
    return false;
  }

  function drawSectionTitle(title) {
    ensureSpace(34);
    cursorY -= 8;
    currentCommands.push('0.059 0.090 0.165 rg');
    currentCommands.push(`BT /F2 11 Tf ${marginX} ${cursorY} Td (${escapePdfText(title)}) Tj ET`);
    cursorY -= 6;
    currentCommands.push('0.831 0.686 0.216 RG 1.2 w');
    currentCommands.push(`${marginX} ${cursorY} m ${marginX + contentW} ${cursorY} l S`);
    cursorY -= 14;
  }

  function drawTable(columns, rows) {
    const rowH = 17;
    const headerH = 20;

    function renderTableHeader() {
      currentCommands.push('0.118 0.161 0.231 rg');
      currentCommands.push(`${marginX} ${cursorY - headerH + 4} ${contentW} ${headerH} re f`);
      let colX = marginX;
      for (const col of columns) {
        currentCommands.push('0.831 0.686 0.216 rg');
        currentCommands.push(`BT /F2 8.2 Tf ${colX + 5} ${cursorY - 9} Td (${escapePdfText(col.header)}) Tj ET`);
        colX += col.width;
      }
      cursorY -= headerH;
    }

    ensureSpace(headerH + rowH);
    renderTableHeader();

    rows.forEach((row, idx) => {
      if (cursorY - rowH < 42) {
        startNewPage();
        renderTableHeader();
      }
      const bgY = cursorY - rowH + 4;
      if (idx % 2 === 0) {
        currentCommands.push('0.980 0.988 0.996 rg');
      } else {
        currentCommands.push('0.945 0.961 0.976 rg');
      }
      currentCommands.push(`${marginX} ${bgY} ${contentW} ${rowH} re f`);

      // Borde inferior sutil de fila
      currentCommands.push('0.85 0.88 0.92 RG 0.4 w');
      currentCommands.push(`${marginX} ${bgY} m ${marginX + contentW} ${bgY} l S`);

      let colX = marginX;
      columns.forEach((col, cIdx) => {
        const rawText = truncateText(row[cIdx] ?? '', col.maxChars || 28);
        currentCommands.push('0.059 0.090 0.165 rg');
        currentCommands.push(`BT /F1 7.8 Tf ${colX + 5} ${cursorY - 8} Td (${escapePdfText(rawText)}) Tj ET`);
        colX += col.width;
      });
      cursorY -= rowH;
    });

    cursorY -= 12;
  }

  // Iniciar Página 1
  startNewPage();

  // 1. Resumen Ejecutivo
  drawSectionTitle('1. RESUMEN PATRIMONIAL Y BALANCE GENERAL');
  drawTable(
    [
      { header: 'INDICADOR DE GESTION', width: 250, maxChars: 45 },
      { header: 'VALOR REGISTRADO', width: 190, maxChars: 30 },
      { header: 'DETALLE OPERATIVO / AUDITORIA', width: 330, maxChars: 60 }
    ],
    [
      ['Obras Catalogadas en Sistema', `${libros.length} Titulos Unicos`, `${totalStock} ejemplares fisicos disponibles en inventario`],
      ['Circulacion y Prestamos Activos', `${prestamosActivos.length} Prestamos Vigentes`, `${prestamos.length} operaciones historicas de prestamo`],
      ['Facturacion Fiscal SAR (ISV 15%)', `${ventas.length} Facturas Emitidas`, `Ingresos Totales Acumulados: ${formatLps(totalVentasLps)}`]
    ]
  );

  // 2. Ventas y Préstamos
  drawSectionTitle(`2. REGISTRO DE VENTAS FISCALES SAR (${ventas.length}) Y PRESTAMOS (${prestamos.length})`);
  drawTable(
    [
      { header: 'TIPO / COMPROBANTE', width: 155, maxChars: 26 },
      { header: 'OBRA LITERARIA', width: 235, maxChars: 40 },
      { header: 'CLIENTE / LECTOR', width: 150, maxChars: 25 },
      { header: 'FECHA / PLAZO', width: 120, maxChars: 20 },
      { header: 'MONTO / ESTADO', width: 110, maxChars: 20 }
    ],
    [
      ...ventas.map(v => [
        `VENTA SAR #${String(v.id_venta || 1).padStart(4, '0')}`,
        v.libro_titulo || v.titulo || v.libro_isbn || 'Obra Literaria',
        v.cliente_nombre || v.cliente_id || 'Consumidor Final',
        v.fecha_venta || v.fecha || 'Registrada',
        formatLps(v.total)
      ]),
      ...prestamos.map(p => [
        `PRESTAMO #${String(p.id_prestamo || p.id || 1).padStart(4, '0')}`,
        p.libro_titulo || p.titulo || p.libro_isbn || 'Obra Literaria',
        p.cliente_nombre || p.cliente_id || 'Lector',
        `Vence: ${p.fecha_devolucion_esperada || p.fecha_vencimiento || '-'}`,
        (p.estado || 'ACTIVO').toUpperCase()
      ])
    ]
  );

  // 3. Catálogo Completo de Libros
  drawSectionTitle(`3. INVENTARIO COMPLETO DEL CATALOGO EDITORIAL (${libros.length} OBRAS)`);
  drawTable(
    [
      { header: 'ISBN', width: 105, maxChars: 18 },
      { header: 'TITULO DE LA OBRA', width: 225, maxChars: 38 },
      { header: 'AUTOR', width: 150, maxChars: 26 },
      { header: 'GENERO', width: 95, maxChars: 16 },
      { header: 'STOCK', width: 55, maxChars: 10 },
      { header: 'VENTA (LPS.)', width: 70, maxChars: 14 },
      { header: 'ALQUILER', width: 70, maxChars: 14 }
    ],
    libros.map(l => [
      l.isbn || '',
      l.titulo || '',
      l.autor || '',
      l.genero || '',
      `${Number(l.stock || 0)} disp.`,
      formatLps(l.precio_venta),
      formatLps(l.precio_prestamo)
    ])
  );

  if (currentCommands.length > 0) {
    pages.push(currentCommands.join('\n'));
  }

  // Agregar pie de página con numeración a cada página
  const totalPages = pages.length;
  const finalPages = pages.map((cmds, idx) => {
    const footer = [
      '0.4 0.45 0.52 rg',
      `BT /F1 8 Tf ${marginX} 20 Td (${escapePdfText(
        `Biblioteca Calixo - Saber de Alejandria | Expediente Oficial Certificado | Pagina ${idx + 1} de ${totalPages}`
      )}) Tj ET`
    ].join('\n');
    return `${cmds}\n${footer}`;
  });

  // Construir objetos PDF 1.4 válidos
  const objects = [];
  // Obj 1: Catalog
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj');
  // Obj 2: Pages placeholder
  const pageObjIds = finalPages.map((_, i) => 5 + i * 2);
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(' ')}] /Count ${finalPages.length} >>\nendobj`
  );
  // Obj 3: Font Helvetica (WinAnsiEncoding)
  objects.push(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj'
  );
  // Obj 4: Font Helvetica-Bold (WinAnsiEncoding)
  objects.push(
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj'
  );

  finalPages.forEach((streamContent, i) => {
    const pageId = 5 + i * 2;
    const contentId = pageId + 1;
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj`
    );
  });

  let pdfBody = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdfBody.length);
    pdfBody += obj + '\n';
  }
  const xrefStart = pdfBody.length;
  pdfBody += `xref\n0 ${objects.length + 1}\n`;
  pdfBody += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdfBody += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdfBody += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const pdfBlob = new Blob([pdfBody], { type: 'application/pdf' });
  triggerBlobDownload(pdfBlob, 'Dossier_Auditoria_Biblioteca_Calixo.pdf');
}
