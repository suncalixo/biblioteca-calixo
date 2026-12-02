import React, { useState } from 'react';
import { 
  FileDown, FileSpreadsheet, FileText, Download, 
  TrendingUp, BookOpen, ShoppingCart, Calendar, CheckCircle2
} from 'lucide-react';
import {
  generatePdfReport,
  generateExcelReport,
  generateWordReport
} from '../services/reportGenerator';

export default function ReportsView({
  stats = {},
  libros = [],
  prestamos = [],
  ventas = [],
  librosCount = 0,
  ventasCount = 0,
  prestamosCount = 0,
  onNotify
}) {
  const [downloading, setDownloading] = useState(null);

  const handleExport = (type) => {
    setDownloading(type);
    try {
      const payload = {
        libros,
        prestamos,
        ventas,
        stats
      };

      if (type === 'pdf') {
        generatePdfReport(payload);
        onNotify?.('Dossier PDF Generado', 'Se descargó Dossier_Auditoria_Biblioteca_Calixo.pdf', 'success');
      } else if (type === 'excel') {
        generateExcelReport(payload);
        onNotify?.('Libro Excel Generado', 'Se descargó Libro_Contable_Biblioteca_Calixo.xlsx', 'success');
      } else if (type === 'word') {
        generateWordReport(payload);
        onNotify?.('Expediente Word Generado', 'Se descargó Reporte_Biblioteca_Calixo.docx', 'success');
      }
    } catch (err) {
      console.error('Error al generar reporte:', err);
      onNotify?.('Error de Exportación', err.message || 'No se pudo generar el documento.', 'error');
    } finally {
      setTimeout(() => setDownloading(null), 900);
    }
  };

  const totalUnidades = libros.reduce((acc, l) => acc + Number(l.stock || 0), 0);
  const totalIngresos =
    ventas.reduce((acc, v) => acc + Number(v.total || 0), 0) ||
    Number(stats.total_ingresos_ventas || 0);

  return (
    <div className="space-y-6">
      
      {/* Banner Principal Adaptable a Modo Claro / Oscuro */}
      <div className="editorial-card p-6 md:p-8 rounded-2xl relative overflow-hidden">
        <div className="max-w-2xl relative z-10">
          <span className="px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase bg-[#D4AF37]/15 text-theme-gold border border-[#D4AF37]/30 font-mono-code">
            Auditoría & Balances Patrimoniales
          </span>
          <h2 className="font-serif-title text-2xl md:text-3xl font-bold text-theme-main mt-2.5">
            Centro de Reportes Oficiales & Auditoría
          </h2>
          <p className="text-xs text-theme-secondary mt-1.5 leading-relaxed">
            Generación y descarga instantánea de expedientes certificados con el membrete de Biblioteca Calixo — Saber de Alejandría. Exporta los datos reales de inventario, circulación y arqueo fiscal SAR en PDF (.pdf), Excel (.xlsx) y Word (.docx).
          </p>
        </div>
      </div>

      {/* Tarjetas Estadísticas Resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="editorial-card p-4 rounded-xl">
          <div className="flex items-center justify-between text-theme-secondary text-xs">
            <span>Obras Catalogadas</span>
            <BookOpen className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <div className="text-xl font-bold text-theme-main font-mono-code mt-2">{libros.length || librosCount}</div>
          <div className="text-[10px] text-emerald-500 font-medium mt-1">
            {totalUnidades} ejemplares físicos en stock
          </div>
        </div>

        <div className="editorial-card p-4 rounded-xl">
          <div className="flex items-center justify-between text-theme-secondary text-xs">
            <span>Préstamos Activos</span>
            <Calendar className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <div className="text-xl font-bold text-theme-main font-mono-code mt-2">{prestamosCount}</div>
          <div className="text-[10px] text-theme-secondary mt-1">Control de retorno automático</div>
        </div>

        <div className="editorial-card p-4 rounded-xl">
          <div className="flex items-center justify-between text-theme-secondary text-xs">
            <span>Transacciones SAR</span>
            <ShoppingCart className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-xl font-bold text-theme-main font-mono-code mt-2">{ventas.length || ventasCount}</div>
          <div className="text-[10px] text-emerald-500 font-medium mt-1">Facturas con CAI e ISV 15%</div>
        </div>

        <div className="editorial-card p-4 rounded-xl">
          <div className="flex items-center justify-between text-theme-secondary text-xs">
            <span>Arqueo de Ventas</span>
            <TrendingUp className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <div className="text-xl font-bold text-theme-price font-mono-code mt-2">
            Lps. {totalIngresos.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-theme-secondary mt-1">Ingresos acumulados en Lempiras</div>
        </div>

      </div>

      {/* Reports Grid - PDF, Excel (XLSX), Word (DOCX) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
        
        {/* PDF (.pdf) */}
        <div className="editorial-card p-6 rounded-2xl flex flex-col justify-between group">
          <div>
            <div className="w-12 h-12 bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-theme-gold rounded-xl flex items-center justify-center mb-4 transition-transform group-hover:scale-105">
              <FileDown className="w-6 h-6" />
            </div>
            <h3 className="font-serif-title text-lg font-bold text-theme-main">Dossier Auditoría PDF (.pdf)</h3>
            <p className="text-xs text-theme-secondary mt-2 leading-relaxed">
              Certificación digital multipágina del catálogo de obras, stock disponible, préstamos activos y ventas SAR en Lempiras (Lps.), con diseño tabular listo para impresión.
            </p>
            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-theme-gold font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Incluye {libros.length || librosCount} obras y arqueo SAR</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            disabled={downloading === 'pdf'}
            className="mt-6 flex items-center justify-center gap-2 w-full py-2.5 px-4 btn-editorial-primary rounded-xl text-xs transition-all cursor-pointer active:scale-95 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{downloading === 'pdf' ? 'Generando PDF...' : 'Descargar en PDF (.pdf)'}</span>
          </button>
        </div>

        {/* Excel (.xlsx) */}
        <div className="editorial-card p-6 rounded-2xl flex flex-col justify-between group">
          <div>
            <div className="w-12 h-12 bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-theme-gold rounded-xl flex items-center justify-center mb-4 transition-transform group-hover:scale-105">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <h3 className="font-serif-title text-lg font-bold text-theme-main">Libro Contable Excel (.xlsx)</h3>
            <p className="text-xs text-theme-secondary mt-2 leading-relaxed">
              Libro nativo de Excel con 4 pestañas estructuradas (Catálogo e Inventario, Préstamos Activos, Ventas SAR y Resumen Ejecutivo), bordes y columnas autoajustadas.
            </p>
            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-theme-gold font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>4 Hojas OpenXML con formato Lps.</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleExport('excel')}
            disabled={downloading === 'excel'}
            className="mt-6 flex items-center justify-center gap-2 w-full py-2.5 px-4 btn-editorial-secondary rounded-xl text-xs transition-all cursor-pointer active:scale-95 disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-theme-gold" />
            <span>{downloading === 'excel' ? 'Generando Excel...' : 'Descargar en Excel (.xlsx)'}</span>
          </button>
        </div>

        {/* Word (.docx) */}
        <div className="editorial-card p-6 rounded-2xl flex flex-col justify-between group">
          <div>
            <div className="w-12 h-12 bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-theme-gold rounded-xl flex items-center justify-center mb-4 transition-transform group-hover:scale-105">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="font-serif-title text-lg font-bold text-theme-main">Documento Ejecutivo Word (.docx)</h3>
            <p className="text-xs text-theme-secondary mt-2 leading-relaxed">
              Expediente Word OpenXML editable con membrete oficial de Biblioteca Calixo — Saber de Alejandría, fecha/hora y tablas con bordes de inventario, préstamos y ventas.
            </p>
            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-theme-gold font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Tablas estructuradas con membrete oficial</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleExport('word')}
            disabled={downloading === 'word'}
            className="mt-6 flex items-center justify-center gap-2 w-full py-2.5 px-4 btn-editorial-secondary rounded-xl text-xs transition-all cursor-pointer active:scale-95 disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-theme-gold" />
            <span>{downloading === 'word' ? 'Generando Word...' : 'Descargar en Word (.docx)'}</span>
          </button>
        </div>

      </div>

    </div>
  );
}
