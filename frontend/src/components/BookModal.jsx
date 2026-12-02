import React, { useState, useEffect, useRef } from 'react';
import { X, BookOpen, AlertCircle, Save, UploadCloud, Image as ImageIcon, Trash2, RefreshCw } from 'lucide-react';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

export default function BookModal({ isOpen, onClose, onSave, editingBook }) {
  const [formData, setFormData] = useState({
    isbn: '',
    titulo: '',
    autor: '',
    genero: '',
    precio_venta: '',
    precio_prestamo: '',
    stock: '',
    sinopsis: '',
    portada: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (editingBook) {
      setFormData({
        isbn: editingBook.isbn || '',
        titulo: editingBook.titulo || '',
        autor: editingBook.autor || '',
        genero: editingBook.genero || '',
        precio_venta: editingBook.precio_venta || '',
        precio_prestamo: editingBook.precio_prestamo || '',
        stock: editingBook.stock ?? '',
        sinopsis: editingBook.sinopsis || '',
        portada: editingBook.portada || ''
      });
      setUploadedFileName(
        editingBook.portada?.startsWith('data:image/') ? 'Portada cargada (Base64)' : ''
      );
    } else {
      setFormData({
        isbn: '',
        titulo: '',
        autor: '',
        genero: '',
        precio_venta: '',
        precio_prestamo: '',
        stock: '',
        sinopsis: '',
        portada: ''
      });
      setUploadedFileName('');
    }
    setError('');
    setIsDragging(false);
  }, [isOpen, editingBook]);

  if (!isOpen) return null;

  // Convierte y optimiza la imagen a DataURL Base64 para persistencia rápida
  const processImageFile = (file) => {
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError('Formato de imagen no válido. Solo se permiten archivos PNG, JPG/JPEG o WEBP.');
      return;
    }

    setError('');
    const reader = new FileReader();
    reader.onload = (ev) => {
      const rawDataUrl = ev.target?.result;
      if (!rawDataUrl) return;

      // Optimizar dimensiones para persistencia fluida en localStorage y Supabase
      const img = new Image();
      img.onload = () => {
        try {
          const maxW = 480;
          const maxH = 720;
          let width = img.width;
          let height = img.height;

          if (width > maxW || height > maxH) {
            const ratio = Math.min(maxW / width, maxH / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const optimizedDataUrl = canvas.toDataURL(outputType, 0.86);
          setFormData(prev => ({ ...prev, portada: optimizedDataUrl }));
          setUploadedFileName(file.name);
        } catch {
          setFormData(prev => ({ ...prev, portada: rawDataUrl }));
          setUploadedFileName(file.name);
        }
      };
      img.onerror = () => {
        setFormData(prev => ({ ...prev, portada: rawDataUrl }));
        setUploadedFileName(file.name);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedFiles = e.dataTransfer?.files;
    if (droppedFiles && droppedFiles.length > 0) {
      processImageFile(droppedFiles[0]);
    }
  };

  const handleFileSelect = (e) => {
    const selected = e.target.files?.[0];
    if (selected) {
      processImageFile(selected);
    }
    e.target.value = '';
  };

  const handleRemoveImage = () => {
    setFormData(prev => ({ ...prev, portada: '' }));
    setUploadedFileName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.isbn.trim()) {
      setError('El ISBN es un campo obligatorio y no puede estar vacío.');
      return;
    }
    if (!formData.titulo.trim()) {
      setError('El título de la obra es obligatorio.');
      return;
    }
    if (!formData.autor.trim()) {
      setError('El nombre del autor es obligatorio.');
      return;
    }
    if (!formData.genero.trim()) {
      setError('El género literario es obligatorio.');
      return;
    }

    const pVenta = parseFloat(formData.precio_venta);
    if (isNaN(pVenta) || pVenta <= 0) {
      setError('El precio de venta debe ser un número positivo mayor a 0.');
      return;
    }

    const pPrestamo = parseFloat(formData.precio_prestamo);
    if (isNaN(pPrestamo) || pPrestamo <= 0) {
      setError('El precio de préstamo debe ser un número positivo mayor a 0.');
      return;
    }

    const stock = parseInt(formData.stock, 10);
    if (isNaN(stock) || stock < 0) {
      setError('El stock físico no puede ser un número negativo.');
      return;
    }

    setLoading(true);
    try {
      await onSave({
        ...formData,
        precio_venta: pVenta,
        precio_prestamo: pPrestamo,
        stock: stock
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Error al guardar el libro.');
    } finally {
      setLoading(false);
    }
  };

  const hasCoverPreview = Boolean(formData.portada && formData.portada.trim() !== '');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-2xl editorial-card border border-[#D4AF37]/35 rounded-3xl shadow-2xl p-6 md:p-8 my-8">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-theme">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center text-[#D4AF37]">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif-title font-bold text-lg text-theme-main">
                {editingBook ? `Editar Obra: ${editingBook.titulo}` : 'Catalogar Nueva Obra Literaria'}
              </h3>
              <p className="text-xs text-theme-secondary">Gestión del acervo bibliográfico de Alejandría</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-theme-secondary hover:text-theme-main transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="py-5 space-y-4">
          
          {error && (
            <div className="flex items-center gap-2 text-rose-500 text-xs bg-rose-500/10 border border-rose-500/25 py-2.5 px-3 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-theme-secondary mb-1">Código ISBN *</label>
              <input
                type="text"
                disabled={!!editingBook}
                value={formData.isbn}
                onChange={e => setFormData({ ...formData, isbn: e.target.value })}
                placeholder="Ej. 978-0-14-044913-6"
                className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs focus:outline-none focus:border-[#D4AF37] font-mono-code disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-theme-secondary mb-1">Género Literario *</label>
              <input
                type="text"
                value={formData.genero}
                onChange={e => setFormData({ ...formData, genero: e.target.value })}
                placeholder="Ej. Filosofía, Épica, Novela..."
                className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-theme-secondary mb-1">Título de la Obra *</label>
              <input
                type="text"
                value={formData.titulo}
                onChange={e => setFormData({ ...formData, titulo: e.target.value })}
                placeholder="Título completo del libro"
                className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-theme-secondary mb-1">Autor / Filósofo *</label>
              <input
                type="text"
                value={formData.autor}
                onChange={e => setFormData({ ...formData, autor: e.target.value })}
                placeholder="Nombre del autor"
                className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-theme-secondary mb-1">Precio Venta (Lps) *</label>
              <input
                type="number"
                step="0.01"
                value={formData.precio_venta}
                onChange={e => setFormData({ ...formData, precio_venta: e.target.value })}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs text-theme-price font-bold font-mono-code focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-theme-secondary mb-1">Precio Alquiler (Lps) *</label>
              <input
                type="number"
                step="0.01"
                value={formData.precio_prestamo}
                onChange={e => setFormData({ ...formData, precio_prestamo: e.target.value })}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs text-theme-gold font-bold font-mono-code focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-theme-secondary mb-1">Existencias Físicas *</label>
              <input
                type="number"
                value={formData.stock}
                onChange={e => setFormData({ ...formData, stock: e.target.value })}
                placeholder="0"
                className="w-full px-3.5 py-2.5 editorial-input rounded-xl text-xs font-bold font-mono-code focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          {/* ZONA DRAG & DROP DE PORTADA DEL LIBRO */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-theme-secondary">
                Portada de la Obra (Arrastrar y Soltar o Seleccionar Imagen)
              </label>
              <span className="text-[10px] text-theme-secondary font-mono-code">
                PNG, JPG, WEBP · Proporción 2:3
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileSelect}
              className="hidden"
            />

            {!hasCoverPreview ? (
              <div
                onDragOver={handleDragOver}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`relative border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer select-none ${
                  isDragging
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15 scale-[1.01] shadow-lg'
                    : 'border-[#D4AF37]/35 hover:border-[#D4AF37] editorial-subsurface'
                }`}
              >
                <div className="flex flex-col items-center justify-center gap-2">
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-colors ${
                    isDragging
                      ? 'bg-[#D4AF37] text-[#0B0F17]'
                      : 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30'
                  }`}>
                    <UploadCloud className="w-5 h-5" />
                  </div>
                  <div className="text-xs font-bold text-theme-main">
                    {isDragging
                      ? '¡Suelta la imagen aquí para cargar la portada!'
                      : 'Arrastra y suelta la portada aquí, o haz clic para explorar'}
                  </div>
                  <p className="text-[11px] text-theme-secondary">
                    Soporta imágenes PNG, JPEG y WEBP. Si se deja vacío, se consultará Open Library por ISBN.
                  </p>
                </div>
              </div>
            ) : (
              <div
                onDragOver={handleDragOver}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-2xl border-2 border-dashed transition-all ${
                  isDragging
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15'
                    : 'border-[#D4AF37]/40 editorial-subsurface'
                }`}
              >
                {/* Vista Previa 2:3 */}
                <div
                  style={{ aspectRatio: '2/3' }}
                  className="w-24 shrink-0 aspect-[2/3] rounded-lg overflow-hidden border border-[#D4AF37]/40 shadow-md bg-[#0B0F17]"
                >
                  <img
                    src={formData.portada}
                    alt="Vista previa de portada"
                    style={{ aspectRatio: '2/3', objectFit: 'cover' }}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Detalles y Acciones de la Portada */}
                <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
                  <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-bold text-emerald-500">
                    <ImageIcon className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {uploadedFileName || 'Vista previa de portada activa'}
                    </span>
                  </div>
                  <p className="text-[11px] text-theme-secondary leading-relaxed">
                    La imagen se ha procesado correctamente y se mostrará en las tarjetas del catálogo y en la ficha editorial. Puedes arrastrar otra imagen encima para reemplazarla.
                  </p>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#D4AF37]/15 hover:bg-[#D4AF37] text-theme-gold hover:text-[#0B0F17] border border-[#D4AF37]/35 transition-all cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Reemplazar Imagen</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-rose-500/15 hover:bg-rose-500 text-rose-400 hover:text-white border border-rose-500/30 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Quitar Portada</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Opción adicional: URL externa manual */}
            {!formData.portada?.startsWith('data:image/') && (
              <input
                type="text"
                value={formData.portada}
                onChange={e => {
                  setFormData({ ...formData, portada: e.target.value });
                  setUploadedFileName('');
                }}
                placeholder="O pega aquí una URL directa de imagen (https://...)"
                className="w-full px-3.5 py-2 editorial-input rounded-xl text-[11px] font-mono-code focus:outline-none focus:border-[#D4AF37]"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-theme-secondary mb-1">Sinopsis de la Obra</label>
            <textarea
              rows={3}
              value={formData.sinopsis}
              onChange={e => setFormData({ ...formData, sinopsis: e.target.value })}
              placeholder="Descripción o contexto de la obra literaria..."
              className="w-full px-3.5 py-2 editorial-input rounded-xl text-xs focus:outline-none focus:border-[#D4AF37] resize-none"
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
              className="gold-glow-btn flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{loading ? 'Guardando...' : 'Guardar Obra'}</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
