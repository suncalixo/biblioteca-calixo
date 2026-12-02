import React, { useState } from 'react';
import { Search, ShoppingCart, FileText, Receipt, ShoppingBag } from 'lucide-react';

export default function VentasView({
  ventas,
  clientes,
  libros,
  activeRole = 'Lector',
  currentClient = null,
  onOpenFactura,
  onNewVenta
}) {
  const [search, setSearch] = useState('');
  const isAdmin = activeRole === 'Bibliotecario';

  const filteredVentas = ventas.filter(v => {
    const q = search.toLowerCase();
    return !q ||
      v.cliente?.toLowerCase().includes(q) ||
      v.libro?.toLowerCase().includes(q) ||
      v.fecha?.includes(q) ||
      String(v.id_venta).includes(q);
  });

  const totalVendido = ventas.reduce((acc, curr) => acc + (curr.total || 0), 0);

  return (
    <div className="space-y-6">
      
      {/* Banner contextual cuando es vista de Cliente ("Mis Compras") */}
      {!isAdmin && (
        <div className="editorial-card p-4 rounded-xl border border-[#D4AF37]/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center text-theme-gold shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif-title font-bold text-sm text-theme-main">
                Mis Compras y Facturas SAR · {currentClient?.nombre || activeRole}
              </h3>
              <p className="text-xs text-theme-secondary">
                Historial personal de obras adquiridas y comprobantes fiscales SAR emitidos a tu nombre.
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-[10px] font-mono-code font-bold bg-[#D4AF37]/15 text-theme-gold border border-[#D4AF37]/30">
            Titular: {currentClient?.nombre || activeRole}
          </span>
        </div>
      )}

      {/* Barra de Control de Facturación & Ventas */}
      <div className="editorial-card p-4 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4">
        
        {/* Barra de Búsqueda */}
        <div className="relative w-full md:w-96 group">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-theme-muted group-focus-within:text-[#D4AF37] transition-colors" />
          <input
            type="text"
            placeholder={
              isAdmin
                ? 'Buscar factura por cliente, libro, fecha o N°...'
                : 'Buscar en mis compras por libro, fecha o N° de factura...'
            }
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 editorial-input rounded-lg text-xs"
          />
        </div>

        {/* Resumen económico rápido y botón */}
        <div className="flex items-center gap-3 w-full md:w-auto justify-end">
          <div className="hidden sm:flex items-center gap-2 px-3 py-2 editorial-subsurface rounded-lg text-xs">
            <span className="text-theme-secondary">
              {isAdmin ? 'Total Facturado:' : 'Total de Mis Compras:'}
            </span>
            <span className="font-mono-code font-bold text-theme-price">
              Lps. {totalVendido.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <button
            type="button"
            onClick={onNewVenta}
            className="flex items-center gap-2 px-4 py-2.5 btn-editorial-primary text-xs uppercase tracking-wider rounded-lg transition-all cursor-pointer whitespace-nowrap active:scale-95"
          >
            <ShoppingCart className="w-4 h-4 stroke-[2.2]" />
            <span>{isAdmin ? 'Emitir Nueva Venta / Factura' : 'Adquirir Obra'}</span>
          </button>
        </div>

      </div>

      {/* Tarjetas de Comprobantes Fiscales SAR Recientes */}
      {filteredVentas.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-serif-title text-sm font-bold text-theme-main flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#D4AF37]" />
              <span>
                {isAdmin
                  ? `Facturas Fiscales SAR Disponibles (${filteredVentas.length})`
                  : `Mis Comprobantes Fiscales SAR (${filteredVentas.length})`}
              </span>
            </h3>
            <span className="text-[11px] text-theme-secondary">Haz clic en cualquier factura para visualizarla o imprimirla</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredVentas.map(v => {
              const numFactura = `001-001-01-${String(v.id_venta).padStart(8, '0')}`;
              return (
                <div
                  key={`card-${v.id_venta}`}
                  onClick={() => onOpenFactura(v.id_venta)}
                  className="editorial-card p-4 rounded-xl cursor-pointer flex flex-col justify-between gap-3 group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono-code font-bold bg-[#D4AF37]/15 text-theme-gold border border-[#D4AF37]/30">
                        FAC #{numFactura}
                      </span>
                      <h4 className="font-serif-title font-bold text-sm text-theme-main mt-1.5 line-clamp-1 group-hover:text-[#D4AF37] transition-colors">
                        {v.libro}
                      </h4>
                      <p className="text-xs text-theme-secondary mt-0.5">
                        Titular: <strong className="text-theme-main">{v.cliente}</strong>
                      </p>
                    </div>
                    <span className="text-[11px] font-mono-code text-theme-muted shrink-0">
                      {v.fecha}
                    </span>
                  </div>

                  <div className="pt-3 border-t border-theme flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-theme-muted block">Total c/ ISV 15%</span>
                      <span className="text-sm font-mono-code font-bold text-theme-price">
                        Lps. {Number(v.total || 0).toFixed(2)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onOpenFactura(v.id_venta); }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 gold-glow-btn rounded-lg text-xs font-bold cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Abrir Factura</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tabla Detallada de Ventas y Facturación */}
      <div className="editorial-card rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="editorial-subsurface text-theme-secondary uppercase font-semibold text-[10px] tracking-wider border-b border-theme">
              <tr>
                <th className="py-3.5 px-4">N° Factura SAR</th>
                <th className="py-3.5 px-4">Fecha de Emisión</th>
                <th className="py-3.5 px-4">Titular / Cliente</th>
                <th className="py-3.5 px-4">Libro / Obra Adquirida</th>
                <th className="py-3.5 px-4 text-center">Cantidad</th>
                <th className="py-3.5 px-4 text-right">Monto Total</th>
                <th className="py-3.5 px-4 text-right">Comprobante Fiscal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {filteredVentas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-theme-secondary">
                    {isAdmin
                      ? 'No se registran facturas o ventas que coincidan con la búsqueda.'
                      : 'Aún no registras compras en tu cuenta personal.'}
                  </td>
                </tr>
              ) : (
                filteredVentas.map(v => (
                  <tr key={v.id_venta} className="hover:bg-[#D4AF37]/5 transition-colors">
                    <td className="py-3.5 px-4 font-mono-code font-bold text-theme-gold">
                      FAC-{String(v.id_venta).padStart(6, '0')}
                    </td>
                    <td className="py-3.5 px-4 text-theme-secondary">{v.fecha}</td>
                    <td className="py-3.5 px-4 font-semibold text-theme-main">{v.cliente}</td>
                    <td className="py-3.5 px-4 text-theme-main max-w-xs truncate">{v.libro}</td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-block px-2.5 py-0.5 editorial-subsurface text-theme-secondary rounded text-[11px] font-mono-code">
                        {v.cantidad} ejemp.
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-code font-bold text-theme-price">
                      Lps. {Number(v.total || 0).toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenFactura(v.id_venta)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#D4AF37]/15 hover:bg-[#D4AF37] text-theme-gold hover:text-[#0B0F17] border border-[#D4AF37]/35 rounded-lg text-xs font-semibold transition-all cursor-pointer active:scale-95"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Ver Factura SAR</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
