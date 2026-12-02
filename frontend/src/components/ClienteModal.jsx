import React, { useState, useEffect } from 'react';
import { X, UserPlus, AlertCircle, Save } from 'lucide-react';

export default function ClienteModal({ isOpen, onClose, onSave, editingCliente }) {
  const [formData, setFormData] = useState({
    id: '',
    nombre: '',
    correo: '',
    telefono: '',
    direccion: '',
    rol: 'Lector'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (editingCliente) {
      setFormData({
        id: editingCliente.id || '',
        nombre: editingCliente.nombre || '',
        correo: editingCliente.correo || '',
        telefono: editingCliente.telefono || '',
        direccion: editingCliente.direccion || '',
        rol: editingCliente.rol || 'Lector'
      });
    } else {
      setFormData({
        id: '',
        nombre: '',
        correo: '',
        telefono: '',
        direccion: '',
        rol: 'Lector'
      });
    }
    setError('');
  }, [isOpen, editingCliente]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.id.trim()) {
      setError('El identificador (DNI/ID) es obligatorio.');
      return;
    }
    if (!formData.nombre.trim()) {
      setError('El nombre completo del usuario no puede estar vacío.');
      return;
    }

    if (formData.correo && !formData.correo.includes('@')) {
      setError('El correo electrónico ingresado no tiene un formato válido.');
      return;
    }

    setLoading(true);
    try {
      await onSave(formData);
      onClose();
    } catch (err) {
      setError(err.message || 'Error al guardar el usuario.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 editorial-modal-backdrop overflow-y-auto">
      <div className="relative w-full max-w-lg editorial-modal rounded-3xl p-6 md:p-8 my-8">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-theme">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center text-theme-gold">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif-title font-bold text-lg text-theme-main">
                {editingCliente ? `Editar Usuario: ${editingCliente.nombre}` : 'Registrar Nuevo Lector / Usuario'}
              </h3>
              <p className="text-xs text-theme-secondary">Padrón oficial de membresías de Alejandría</p>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-theme-secondary mb-1">DNI / Identificador *</label>
              <input
                type="text"
                disabled={!!editingCliente}
                value={formData.id}
                onChange={e => setFormData({ ...formData, id: e.target.value })}
                placeholder="Ej. 0801-1995-12345"
                className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs font-mono-code disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-theme-secondary mb-1">Rol de Membresía *</label>
              <select
                value={formData.rol}
                onChange={e => setFormData({ ...formData, rol: e.target.value })}
                className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs text-theme-gold font-semibold"
              >
                <option value="Lector">Lector General</option>
                <option value="Estudiante">Estudiante Universitario</option>
                <option value="Investigador">Investigador Histórico</option>
                <option value="Comprador">Comprador Asiduo</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-theme-secondary mb-1">Nombre Completo *</label>
            <input
              type="text"
              value={formData.nombre}
              onChange={e => setFormData({ ...formData, nombre: e.target.value })}
              placeholder="Nombre y Apellidos"
              className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-theme-secondary mb-1">Correo Electrónico</label>
              <input
                type="email"
                value={formData.correo}
                onChange={e => setFormData({ ...formData, correo: e.target.value })}
                placeholder="usuario@correo.com"
                className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-theme-secondary mb-1">Número Telefónico</label>
              <input
                type="tel"
                value={formData.telefono}
                onChange={e => setFormData({ ...formData, telefono: e.target.value })}
                placeholder="+504 9999-0000"
                className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-theme-secondary mb-1">Dirección de Residencia</label>
            <input
              type="text"
              value={formData.direccion}
              onChange={e => setFormData({ ...formData, direccion: e.target.value })}
              placeholder="Colonia, Ciudad, Referencia..."
              className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs"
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
              <Save className="w-4 h-4" />
              <span>{loading ? 'Guardando...' : 'Guardar Usuario'}</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
