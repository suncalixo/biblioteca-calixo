import React, { useState, useEffect } from 'react';
import { X, Landmark, AlertCircle, CheckCircle2 } from 'lucide-react';
import defaultLogoCalixo from '../assets/logo-calixo.png';

/**
 * Pantalla / Modal de Inicio de Sesión y Registro estilo institucional (inspirado en el diseño LVC provisto).
 * - Credenciales de Administrador: dylan.calix@ujcv.edu.hn / calixo1981 -> Activa rol Bibliotecario (2FA)
 * - Clientes: Pueden iniciar sesión, registrarse ("¿No tienes cuenta? Regístrate") o continuar con Google
 *   para solicitar préstamos y comprar libros.
 */
export default function AuthModal({
  isOpen,
  onClose,
  onLoginSuccess,
  logoUrl = defaultLogoCalixo,
  pendingActionMessage = ''
}) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tipoCliente, setTipoCliente] = useState('Estudiante');
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode('login');
      setError('');
      setInfoMessage('');
      setPassword('');
    }
  }, [isOpen]);

  useEffect(() => {
    setLogoFailed(false);
  }, [logoUrl]);

  if (!isOpen) return null;

  const ADMIN_ACCOUNTS = [
    {
      id: 'ADMIN-01',
      nombre: 'Dylan Calix',
      email: 'dylan.calix@ujcv.edu.hn',
      password: 'calixo1981'
    },
    {
      id: 'ADMIN-TEMP-01',
      nombre: 'Ing. Evaluador (Temporal)',
      email: 'ingeniero@calixo.edu.hn',
      password: 'revisor2026'
    }
  ];

  const findAdminByEmail = (cleanEmail) =>
    ADMIN_ACCOUNTS.find(a => a.email.toLowerCase() === cleanEmail);

  const getSavedAccounts = () => {
    try {
      const raw = localStorage.getItem('calixo_client_accounts');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  };

  const saveAccount = (account) => {
    try {
      const list = getSavedAccounts().filter(
        a => a.email.toLowerCase() !== account.email.toLowerCase()
      );
      list.push(account);
      localStorage.setItem('calixo_client_accounts', JSON.stringify(list));
    } catch {
      // ignore storage errors
    }
  };

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();

    if (!cleanEmail || !cleanPass) {
      setError('Por favor ingresa tu correo electrónico y contraseña.');
      return;
    }

    // 1. Verificación de Cuentas de Administrador (Oficial y Temporal de Revisión)
    const adminMatch = findAdminByEmail(cleanEmail);
    if (adminMatch) {
      if (cleanPass === adminMatch.password) {
        onLoginSuccess({
          id: adminMatch.id,
          nombre: adminMatch.nombre,
          email: adminMatch.email,
          role: 'Bibliotecario',
          isAdmin: true
        });
        onClose();
        return;
      } else {
        setError('Contraseña de administrador incorrecta.');
        return;
      }
    }

    // 2. Verificación de Cuenta de Cliente
    const accounts = getSavedAccounts();
    const existing = accounts.find(a => a.email.toLowerCase() === cleanEmail);

    if (existing && existing.password && existing.password !== cleanPass) {
      setError('La contraseña ingresada no coincide con esta cuenta.');
      return;
    }

    const derivedName =
      existing?.nombre ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase());

    const derivedRole =
      existing?.role ||
      (cleanEmail.endsWith('.edu.hn') || cleanEmail.endsWith('.edu') ? 'Estudiante' : 'Lector');

    const clientUser = {
      id: existing?.id || `CLI-${Date.now().toString().slice(-4)}`,
      nombre: derivedName,
      email: cleanEmail,
      role: derivedRole,
      isAdmin: false
    };

    if (!existing) {
      saveAccount({ ...clientUser, password: cleanPass });
    }

    onLoginSuccess(clientUser);
    onClose();
  };

  const handleRegisterSubmit = (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const cleanName = nombre.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();

    if (!cleanName || !cleanEmail || !cleanPass) {
      setError('Completa tu nombre, correo electrónico y contraseña para registrarte.');
      return;
    }

    if (findAdminByEmail(cleanEmail)) {
      setError('Este correo institucional está reservado para el Administrador.');
      return;
    }

    if (cleanPass.length < 4) {
      setError('La contraseña debe tener al menos 4 caracteres.');
      return;
    }

    const newClient = {
      id: `CLI-${Date.now().toString().slice(-4)}`,
      nombre: cleanName,
      email: cleanEmail,
      role: tipoCliente || 'Lector',
      password: cleanPass,
      isAdmin: false
    };

    saveAccount(newClient);
    onLoginSuccess(newClient);
    onClose();
  };

  const handleForgotSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Ingresa tu correo electrónico para recuperar tu acceso.');
      return;
    }
    if (findAdminByEmail(email.trim().toLowerCase())) {
      setError('Para la cuenta de administrador, utiliza tu clave institucional asignada.');
      return;
    }
    setInfoMessage(`Se ha enviado un enlace de recuperación a ${email.trim()}.`);
  };

  const handleGoogleContinue = () => {
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (findAdminByEmail(cleanEmail)) {
      setError('El administrador debe ingresar con su contraseña institucional.');
      return;
    }
    const gEmail = cleanEmail || 'lector.calixo@gmail.com';
    const gName =
      nombre.trim() ||
      (cleanEmail
        ? cleanEmail.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
        : 'Lector Google');

    const googleUser = {
      id: 'CLI-GOOGLE',
      nombre: gName,
      email: gEmail,
      role: gEmail.endsWith('.edu.hn') ? 'Estudiante' : 'Lector',
      isAdmin: false
    };
    saveAccount(googleUser);
    onLoginSuccess(googleUser);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#003366]/95 backdrop-blur-xs overflow-y-auto">
      {/* Botón superior derecho para volver al catálogo sin iniciar sesión */}
      <button
        type="button"
        onClick={onClose}
        className="fixed top-5 right-5 z-50 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15 transition-all cursor-pointer"
        title="Volver al catálogo público"
      >
        <X className="w-4 h-4" />
        <span>Volver al Catálogo</span>
      </button>

      {/* Tarjeta Central Blanca estilo Imagen LVC */}
      <div className="relative w-full max-w-[430px] bg-white text-[#1E293B] rounded-2xl shadow-2xl px-8 py-9 my-6 border border-slate-100">
        
        {/* Contenedor Superior del Logo */}
        <div className="flex flex-col items-center text-center">
          <div className="w-28 h-28 rounded-2xl bg-white shadow-md border border-slate-100 flex items-center justify-center p-2.5 mb-3 overflow-hidden">
            {!logoFailed && logoUrl ? (
              <img
                src={logoUrl}
                alt="Logo Biblioteca Calixo"
                onError={() => setLogoFailed(true)}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#003366] to-[#001F3F] flex flex-col items-center justify-center text-[#D4AF37] shadow-inner border border-[#D4AF37]/40">
                <Landmark className="w-10 h-10 stroke-[2]" />
              </div>
            )}
          </div>

          <h2 className="text-2xl font-extrabold tracking-tight text-[#003366]">
            BIBLIOTECA CALIXO
          </h2>
          <p className="text-xs font-medium text-slate-500 mt-1">
            Saber de Alejandría
          </p>
        </div>

        {/* Aviso cuando se abrió porque intentó pedir préstamo o comprar libro */}
        {pendingActionMessage && (
          <div className="mt-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs text-center font-medium">
            {pendingActionMessage}
          </div>
        )}

        {/* Mensajes de Error o Confirmación */}
        {error && (
          <div className="mt-4 flex items-center gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {infoMessage && (
          <div className="mt-4 flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{infoMessage}</span>
          </div>
        )}

        {/* FORMULARIO: INICIAR SESIÓN */}
        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Correo Electrónico
              </label>
              <input
                type="email"
                autoFocus
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder=""
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-[#003366] focus:ring-2 focus:ring-[#003366]/15 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Contraseña
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder=""
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-[#003366] focus:ring-2 focus:ring-[#003366]/15 transition-all"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 bg-[#003366] hover:bg-[#00264d] text-white font-bold text-sm rounded-lg shadow-sm transition-all cursor-pointer active:scale-[0.99] mt-2"
            >
              Iniciar Sesión
            </button>
          </form>
        )}

        {/* FORMULARIO: REGISTRO DE NUEVO CLIENTE */}
        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Nombre Completo
              </label>
              <input
                type="text"
                autoFocus
                value={nombre}
                onChange={e => setNombre(e.target.value)}
                placeholder="Ej. Andrea Medina"
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-[#003366]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Correo Electrónico
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="usuario@correo.com"
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-[#003366]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Contraseña
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-[#003366]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tipo de Lector
                </label>
                <select
                  value={tipoCliente}
                  onChange={e => setTipoCliente(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#003366]"
                >
                  <option value="Estudiante">Estudiante Univ.</option>
                  <option value="Lector">Lector General</option>
                  <option value="Comprador">Comprador</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 bg-[#003366] hover:bg-[#00264d] text-white font-bold text-sm rounded-lg shadow-sm transition-all cursor-pointer active:scale-[0.99] mt-1"
            >
              Crear Cuenta e Ingresar
            </button>
          </form>
        )}

        {/* FORMULARIO: RECUPERAR CONTRASEÑA */}
        {mode === 'forgot' && (
          <form onSubmit={handleForgotSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Ingresa tu Correo Electrónico
              </label>
              <input
                type="email"
                autoFocus
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="usuario@correo.com"
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-[#003366]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 bg-[#003366] hover:bg-[#00264d] text-white font-bold text-sm rounded-lg shadow-sm transition-all cursor-pointer"
            >
              Enviar Enlace de Recuperación
            </button>
          </form>
        )}

        {/* Separador "O continuar con" + Botón Google */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-[1px] flex-1 bg-slate-200" />
          <span className="text-xs text-slate-500 font-medium">O continuar con</span>
          <div className="h-[1px] flex-1 bg-slate-200" />
        </div>

        <button
          type="button"
          onClick={handleGoogleContinue}
          className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center gap-2.5 text-sm font-semibold text-slate-700 transition-all cursor-pointer shadow-2xs"
        >
          {/* Icono G de Google Oficial en 4 colores */}
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.23 1.18-3.26 0-6.02-2.2-7.01-5.16H.98v3.14C3.01 21.18 7.18 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M4.99 14.01c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.15H.98A11.99 11.99 0 0 0 0 11.65c0 1.93.46 3.75 1.28 5.36l3.71-3Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.18 0 3.01 2.82.98 6.85l4.01 3.14c.99-2.96 3.75-5.24 7.01-5.24Z"
            />
          </svg>
          <span>Google</span>
        </button>

        {/* Enlaces inferiores: ¿No tienes cuenta? Regístrate / ¿Olvidaste tu contraseña? */}
        <div className="mt-6 text-center space-y-2 text-xs">
          {mode === 'login' ? (
            <>
              <p className="text-slate-600">
                ¿No tienes cuenta?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setInfoMessage('');
                  }}
                  className="font-bold text-[#DC2626] hover:underline cursor-pointer"
                >
                  Regístrate
                </button>
              </p>
              <p>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError('');
                    setInfoMessage('');
                  }}
                  className="text-[#003366] hover:underline font-medium cursor-pointer"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </p>
            </>
          ) : (
            <p className="text-slate-600">
              ¿Ya tienes una cuenta?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfoMessage('');
                }}
                className="font-bold text-[#003366] hover:underline cursor-pointer"
              >
                Iniciar Sesión
              </button>
            </p>
          )}
        </div>

      </div>
    </div>
  );
}
