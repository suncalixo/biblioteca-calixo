import React, { useState, useEffect } from 'react';
import { X, Calendar, AlertCircle } from 'lucide-react';

export default function PrestamoModal({ isOpen, onClose, onSave, clientes, libros, preselectedBook }) {
  const [clienteId, setClienteId] = useState('');
  const [isbn, setIsbn] = useState(preselectedBook?.isbn || '');
  const [dias, setDias] = useState(14);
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
    setDias(14);
    setError('');
  }, [isOpen, preselectedBook, libros, clientes]);

  if (!isOpen) return null;

  const selectedLibro = libros.find(l => l.isbn === isbn);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!clienteId) {
      setError('Debes seleccionar un usuario / lector.');
      return;
    }
    if (!isbn) {
      setError('Debes seleccionar un libro.');
      return;
    }
    const d = parseInt(dias, 10);
    if (isNaN(d) || d <= 0) {
      setError('Los días de préstamo deben ser un número positivo.');
      return;
    }
    if (selectedLibro && selectedLibro.stock <= 0) {
      setError('No hay ejemplares disponibles para préstamo de este libro.');
      return;
    }

    setLoading(true);
    try {
      await onSave({
        cliente_id: clienteId,
        isbn,
        dias: d
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Error al registrar el préstamo.');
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
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif-title font-bold text-lg text-theme-main">
                Registrar Salida de Préstamo
              </h3>
              <p className="text-xs text-theme-secondary">Control de circulación bibliográfica</p>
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
            <label className="block text-xs font-semibold text-theme-secondary mb-1">Usuario / Lector *</label>
            <select
              value={clienteId}
              onChange={e => setClienteId(e.target.value)}
              className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs"
            >
              <option value="">-- Seleccionar Lector --</option>
              {clientes.map(c => (
                <option key={c.id} value={c.id}>
                  {c.nombre} ({c.rol} - {c.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-theme-secondary mb-1">Libro a Prestar *</label>
            <select
              value={isbn}
              onChange={e => setIsbn(e.target.value)}
              className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs"
            >
              <option value="">-- Seleccionar Libro --</option>
              {libros.map(l => (
                <option key={l.isbn} value={l.isbn} disabled={l.stock <= 0}>
                  {l.titulo} — Tarifa Lps. {Number(l.precio_prestamo || 0).toFixed(2)} ({l.stock > 0 ? 'Disponible' : 'Agotado'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-theme-secondary mb-1">Días de Préstamo Otorgados *</label>
            <input
              type="number"
              min={1}
              max={60}
              value={dias}
              onChange={e => setDias(e.target.value)}
              className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs font-mono-code"
            />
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
              <Calendar className="w-4 h-4" />
              <span>{loading ? 'Registrando...' : 'Confirmar Préstamo'}</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
