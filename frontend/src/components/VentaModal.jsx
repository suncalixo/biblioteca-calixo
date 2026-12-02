import React, { useState, useEffect } from 'react';
import { X, ShoppingCart, AlertCircle } from 'lucide-react';

export default function VentaModal({ isOpen, onClose, onSave, clientes, libros, preselectedBook }) {
  const [clienteId, setClienteId] = useState('');
  const [isbn, setIsbn] = useState(preselectedBook?.isbn || '');
  const [cantidad, setCantidad] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (preselectedBook) {
      setIsbn(preselectedBook.isbn);
    } else if (libros.length > 0 && !isbn) {
      setIsbn(libros[0].isbn);
    }
    if (clientes.length > 0 && !clienteId) {
      setClienteId(clientes[0].id);
    }
    setCantidad(1);
    setError('');
  }, [isOpen, preselectedBook, libros, clientes]);

  if (!isOpen) return null;

  const selectedLibro = libros.find(l => l.isbn === isbn);
  const total = selectedLibro ? selectedLibro.precio_venta * cantidad : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!clienteId) {
      setError('Debes seleccionar un cliente.');
      return;
    }
    if (!isbn) {
      setError('Debes seleccionar un libro.');
      return;
    }
    const c = parseInt(cantidad, 10);
    if (isNaN(c) || c <= 0) {
      setError('La cantidad debe ser mayor a 0.');
      return;
    }
    if (selectedLibro && selectedLibro.stock < c) {
      setError(`Stock insuficiente. Solo quedan ${selectedLibro.stock} ejemplares.`);
      return;
    }

    setLoading(true);
    try {
      await onSave({
        cliente_id: clienteId,
        isbn,
        cantidad: c
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Error al procesar la venta.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 editorial-modal-backdrop overflow-y-auto">
      <div className="relative w-full max-w-md editorial-modal rounded-3xl p-6 md:p-8 my-8">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-theme">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center text-theme-gold">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif-title font-bold text-lg text-theme-main">
                Emitir Venta & Factura SAR
              </h3>
              <p className="text-xs text-theme-secondary">Comprobante fiscal con CAI e ISV 15%</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-theme-secondary hover:text-theme-main editorial-subsurface transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="py-5 space-y-4">
          
          {error && (
            <div className="flex items-center gap-2 text-rose-500 text-xs bg-rose-500/10 border border-rose-500/25 py-2.5 px-3 rounded-xl font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-theme-secondary mb-1">Cliente Adquiriente *</label>
            <select
              value={clienteId}
              onChange={e => setClienteId(e.target.value)}
              className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs"
            >
              <option value="">-- Seleccionar Cliente --</option>
              {clientes.map(c => (
                <option key={c.id} value={c.id}>
                  {c.nombre} (ID: {c.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-theme-secondary mb-1">Libro a Vender *</label>
            <select
              value={isbn}
              onChange={e => setIsbn(e.target.value)}
              className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs"
            >
              <option value="">-- Seleccionar Libro --</option>
              {libros.map(l => (
                <option key={l.isbn} value={l.isbn} disabled={l.stock <= 0}>
                  {l.titulo} — Lps. {Number(l.precio_venta || 0).toFixed(2)} ({l.stock > 0 ? 'Disponible' : 'Agotado'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-theme-secondary mb-1">Cantidad de Ejemplares *</label>
            <input
              type="number"
              min={1}
              max={selectedLibro ? selectedLibro.stock : 100}
              value={cantidad}
              onChange={e => setCantidad(e.target.value)}
              className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs font-mono-code"
            />
          </div>

          {/* Subtotal Preview */}
          <div className="editorial-subsurface p-4 rounded-2xl flex justify-between items-center text-xs">
            <span className="text-theme-secondary font-medium">Total Facturado:</span>
            <span className="text-theme-price font-mono-code font-bold text-base">
              Lps. {total.toFixed(2)}
            </span>
          </div>

          {/* Footer buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-theme">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold text-theme-secondary hover:text-theme-main editorial-subsurface rounded-xl transition-all cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-5 py-2.5 text-xs btn-editorial-primary rounded-xl transition-all cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>{loading ? 'Procesando...' : 'Confirmar Venta y Ver Factura'}</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
