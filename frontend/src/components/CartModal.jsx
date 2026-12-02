import React, { useState, useEffect } from 'react';
import { ShoppingBag, Calendar, Trash2, X, AlertCircle } from 'lucide-react';
import DynamicBookCover from './DynamicBookCover';

export default function CartModal({ 
  isOpen, 
  onClose, 
  cartItems, 
  onRemoveItem, 
  onClearCart, 
  clientes, 
  onConfirmBatchLoan, 
  onConfirmBatchSale 
}) {
  const [clienteId, setClienteId] = useState(clientes.length > 0 ? clientes[0].id : '');
  const [diasPrestamo, setDiasPrestamo] = useState(14);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && clientes.length > 0 && !clientes.some(c => c.id === clienteId)) {
      setClienteId(clientes[0].id);
    }
    if (isOpen) setError('');
  }, [isOpen, clientes, clienteId]);

  if (!isOpen) return null;

  const totalVenta = cartItems.reduce((acc, item) => acc + (item.precio_venta || 0) * (item.quantity || 1), 0);
  const totalAlquiler = cartItems.reduce((acc, item) => acc + (item.precio_prestamo || 0) * (item.quantity || 1), 0);

  const handleCheckoutSale = async () => {
    if (!clienteId) {
      setError("Por favor selecciona un cliente para facturar.");
      return;
    }
    setError('');
    setProcessing(true);
    try {
      await onConfirmBatchSale(clienteId, cartItems);
      onClose();
    } catch (err) {
      setError(err.message || "Error procesando la compra múltiple.");
    } finally {
      setProcessing(false);
    }
  };

  const handleCheckoutLoan = async () => {
    if (!clienteId) {
      setError("Por favor selecciona un usuario para registrar los préstamos.");
      return;
    }
    setError('');
    setProcessing(true);
    try {
      await onConfirmBatchLoan(clienteId, cartItems, diasPrestamo);
      onClose();
    } catch (err) {
      setError(err.message || "Error procesando el préstamo múltiple.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 editorial-modal-backdrop overflow-y-auto">
      <div className="relative w-full max-w-2xl editorial-modal rounded-3xl p-6 md:p-8 my-8 max-h-[90vh] flex flex-col">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-theme">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center text-theme-gold">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif-title text-xl font-bold text-theme-main">
                Carrito de Obras & Reservas
              </h3>
              <p className="text-xs text-theme-secondary">{cartItems.length} libro(s) seleccionado(s)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-theme-secondary hover:text-theme-main editorial-subsurface cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="my-3 p-3 bg-rose-500/10 border border-rose-500/30 text-rose-500 rounded-xl text-xs flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Lista de Items */}
        <div className="flex-1 overflow-y-auto space-y-3 py-4 pr-2 scrollbar-thin">
          {cartItems.length === 0 ? (
            <div className="text-center py-12 text-theme-secondary">
              <ShoppingBag className="w-12 h-12 text-theme-muted opacity-50 mx-auto mb-3" />
              <p className="text-sm font-semibold text-theme-main">Tu carrito de reservas está vacío.</p>
              <p className="text-xs mt-1">Explora el catálogo y añade obras para compras o préstamos múltiples.</p>
            </div>
          ) : (
            cartItems.map((item) => (
              <div 
                key={item.isbn}
                className="flex items-center justify-between p-3 editorial-subsurface rounded-2xl gap-3 transition-colors"
              >
                <div className="w-12 h-16 rounded-lg overflow-hidden shrink-0 border border-theme">
                  <DynamicBookCover 
                    isbn={item.isbn} 
                    title={item.titulo} 
                    author={item.autor} 
                    coverUrl={item.portada} 
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-xs text-theme-main truncate">{item.titulo}</h4>
                  <p className="text-[11px] text-theme-gold font-medium truncate">{item.autor}</p>
                  <div className="flex flex-wrap gap-3 text-[10px] font-mono-code text-theme-secondary mt-1">
                    <span>Venta: <strong className="text-theme-price">Lps. {Number(item.precio_venta || 0).toFixed(2)}</strong></span>
                    <span>Alquiler: <strong className="text-theme-price">Lps. {Number(item.precio_prestamo || 0).toFixed(2)}</strong></span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-theme-secondary font-mono-code">Cant: {item.quantity || 1}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.isbn)}
                    className="p-1.5 text-theme-secondary hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                    title="Eliminar del carrito"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {cartItems.length > 0 && (
          <div className="pt-4 border-t border-theme space-y-4">
            
            {/* Selector de Cliente y Días */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 editorial-subsurface p-3.5 rounded-2xl">
              <div>
                <label className="block text-[11px] font-semibold text-theme-secondary mb-1">Cliente / Usuario:</label>
                <select
                  value={clienteId}
                  onChange={e => setClienteId(e.target.value)}
                  className="w-full px-3 py-2 editorial-input rounded-xl text-xs font-medium"
                >
                  {clientes.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} ({c.rol} - {c.id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-theme-secondary mb-1">Días de Préstamo (si aplica):</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={diasPrestamo}
                  onChange={e => setDiasPrestamo(parseInt(e.target.value, 10) || 14)}
                  className="w-full px-3 py-2 editorial-input rounded-xl text-xs font-mono-code font-medium"
                />
              </div>
            </div>

            {/* Totales Resumen */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-xs">
              <span className="text-theme-secondary">
                Total Compra: <strong className="text-theme-price font-mono-code text-sm">Lps. {totalVenta.toFixed(2)}</strong>
              </span>
              <span className="text-theme-secondary">
                Total Préstamo: <strong className="text-theme-price font-mono-code text-sm">Lps. {totalAlquiler.toFixed(2)}</strong>
              </span>
            </div>

            {/* Acciones de Checkout */}
            <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
              <button
                type="button"
                onClick={onClearCart}
                className="px-4 py-2 text-xs font-semibold text-theme-secondary hover:text-theme-main editorial-subsurface rounded-xl cursor-pointer transition-colors"
              >
                Vaciar
              </button>

              <button
                type="button"
                onClick={handleCheckoutLoan}
                disabled={processing}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 btn-editorial-secondary rounded-xl text-xs cursor-pointer disabled:opacity-50 active:scale-95"
              >
                <Calendar className="w-4 h-4 text-theme-gold" />
                <span>Confirmar Préstamo de Lote</span>
              </button>

              <button
                type="button"
                onClick={handleCheckoutSale}
                disabled={processing}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 btn-editorial-primary rounded-xl text-xs cursor-pointer disabled:opacity-50 active:scale-95"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Confirmar Compra de Lote</span>
              </button>
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
