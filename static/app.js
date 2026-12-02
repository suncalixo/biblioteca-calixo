/**
 * Sistema de Biblioteca - Biblioteca Calixo
 * Lógica Frontend e Interfaz Interactiva en JavaScript
 */

// ==========================================================
// ESTADO GLOBAL DE LA APLICACIÓN
// ==========================================================
const state = {
    libros: [],
    clientes: [],
    ventas: [],
    prestamos: [],
    generos: [],
    stats: {},
    activeRole: 'Bibliotecario',
    selectedGenre: 'todos',
    catalogSearchQuery: '',
    catalogViewMode: 'cards',
    editingBookIsbn: null,
    editingClientId: null,
    pendingDeleteAction: null,
    selectedBookForDetail: null
};

// ==========================================================
// INICIALIZACIÓN AL CARGAR LA PÁGINA
// ==========================================================
document.addEventListener('DOMContentLoaded', () => {
    cargarTodosLosDatos();
    actualizarFechaHeader();
});

function actualizarFechaHeader() {
    const hoy = new Date();
    const opciones = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const fechaFormateada = hoy.toLocaleDateString('es-ES', opciones);
    const elem = document.querySelector('.tagline');
    if (elem) {
        elem.innerHTML = `Inspirada en el Saber de Alejandría &bull; ${fechaFormateada.charAt(0).toUpperCase() + fechaFormateada.slice(1)}`;
    }
}

// ==========================================================
// CLIENTE HTTP PARA API REST
// ==========================================================
async function apiFetch(endpoint, options = {}) {
    try {
        const defaultHeaders = {
            'Accept': 'application/json'
        };
        if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
            defaultHeaders['Content-Type'] = 'application/json';
            options.body = JSON.stringify(options.body);
        }
        options.headers = { ...defaultHeaders, ...options.headers };

        const response = await fetch(endpoint, options);
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const errorMsg = data.error || `Error del servidor (${response.status})`;
            throw new Error(errorMsg);
        }
        return data;
    } catch (err) {
        throw err;
    }
}

// ==========================================================
// CARGA Y SINCRONIZACIÓN DE DATOS
// ==========================================================
async function cargarTodosLosDatos() {
    try {
        await Promise.all([
            cargarEstadisticas(),
            cargarLibros(),
            cargarGeneros(),
            cargarClientes(),
            cargarVentas(),
            cargarPrestamos()
        ]);
    } catch (err) {
        showToast('Error de Carga', 'No se pudieron sincronizar los datos: ' + err.message, 'error');
    }
}

async function cargarEstadisticas() {
    const res = await apiFetch('/api/stats');
    if (res.success) {
        state.stats = res.data;
        renderEstadisticas();
    }
}

function renderEstadisticas() {
    const s = state.stats;
    document.getElementById('stat-total-libros').textContent = s.total_libros || 0;
    document.getElementById('stat-prestamos-activos').textContent = s.prestamos_activos || 0;
    document.getElementById('stat-total-ingresos').textContent = `Lps. ${(s.total_ingresos_ventas || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    document.getElementById('stat-total-clientes').textContent = s.total_clientes || 0;
}

async function cargarLibros() {
    const res = await apiFetch('/api/libros');
    if (res.success) {
        state.libros = res.data;
        renderCatalogo();
    }
}

async function cargarGeneros() {
    const res = await apiFetch('/api/generos');
    if (res.success) {
        state.generos = res.data;
        renderGenerosChips();
    }
}

async function cargarClientes() {
    const res = await apiFetch('/api/clientes');
    if (res.success) {
        state.clientes = res.data;
        renderClientes();
        poblarSelectoresClientes();
    }
}

async function cargarVentas() {
    const res = await apiFetch('/api/ventas');
    if (res.success) {
        state.ventas = res.data;
        renderVentas();
    }
}

async function cargarPrestamos() {
    const res = await apiFetch('/api/prestamos');
    if (res.success) {
        state.prestamos = res.data;
        renderPrestamos();
    }
}

// ==========================================================
// GESTIÓN DE ROLES DE USUARIO
// ==========================================================
function cambiarRol(rol) {
    // Require 2FA when switching TO Bibliotecario
    if (rol === 'Bibliotecario' && state.activeRole !== 'Bibliotecario') {
        requerir2FA(() => {
            state.activeRole = 'Bibliotecario';
            _aplicarBadgeRol('Bibliotecario');
            actualizarPermisosInterfaz();
            showToast('Acceso Completo', 'Modo Bibliotecario activado con 2FA.', 'success');
        });
        // Revert the <select> visually while 2FA is pending
        const sel = document.getElementById('active-role');
        if (sel) sel.value = state.activeRole;
        return;
    }
    state.activeRole = rol;
    _aplicarBadgeRol(rol);
    actualizarPermisosInterfaz();
    showToast('Rol Cambiado', `Ahora estás operando como: ${rol}`, 'info');
}

function _aplicarBadgeRol(rol) {
    const badge = document.getElementById('role-badge');
    if (!badge) return;
    if (rol === 'Bibliotecario') {
        badge.className = 'badge badge-primary';
        badge.textContent = 'Acceso Completo';
    } else if (rol === 'Estudiante') {
        badge.className = 'badge badge-purple';
        badge.textContent = 'Tarifa Estudiantil';
    } else if (rol === 'Lector') {
        badge.className = 'badge badge-warning';
        badge.textContent = 'Modo Lectura';
    } else if (rol === 'Comprador') {
        badge.className = 'badge badge-success';
        badge.textContent = 'Modo Compras';
    }
}

// ==========================================================
// 2FA — AUTENTICACIÓN DE DOS FACTORES (TOTP)
// ==========================================================
let _2fa_pendingAction = null;
let _2fa_timerInterval = null;

function requerir2FA(accion) {
    _2fa_pendingAction = accion;
    // Reset OTP inputs
    for (let i = 0; i < 6; i++) {
        const inp = document.getElementById(`otp-${i}`);
        if (inp) { inp.value = ''; inp.classList.remove('is-invalid'); }
    }
    const errEl = document.getElementById('twofa-error-msg');
    if (errEl) errEl.classList.add('hidden');
    // Hide QR by default
    const qrC = document.getElementById('twofa-qr-container');
    if (qrC) qrC.classList.add('hidden');
    const qrLbl = document.getElementById('twofa-qr-toggle-label');
    if (qrLbl) qrLbl.textContent = 'Ver Código QR para Vincular App Móvil';
    // Start live timer and load status
    _start2FATimer();
    _cargar2FAStatus();
    abrirModal('modal-2fa');
    setTimeout(() => { const f = document.getElementById('otp-0'); if (f) f.focus(); }, 300);
}

async function _cargar2FAStatus() {
    try {
        const res = await apiFetch('/api/2fa/status');
        if (res.success) {
            const qrImg = document.getElementById('twofa-qr-image');
            const secretEl = document.getElementById('twofa-secret-code');
            const liveEl = document.getElementById('twofa-live-totp-display');
            if (qrImg) qrImg.src = res.data.qr_code_base64;
            if (secretEl) secretEl.textContent = res.data.secret;
            if (liveEl) liveEl.textContent = res.data.current_code;
        }
    } catch(e) {}
}

function _start2FATimer() {
    if (_2fa_timerInterval) clearInterval(_2fa_timerInterval);
    function update() {
        const remaining = 30 - (Math.floor(Date.now() / 1000) % 30);
        const secEl = document.getElementById('twofa-timer-sec');
        if (secEl) secEl.textContent = remaining;
        apiFetch('/api/2fa/status').then(r => {
            if (r.success) {
                const el = document.getElementById('twofa-live-totp-display');
                if (el) el.textContent = r.data.current_code;
            }
        }).catch(() => {});
    }
    update();
    _2fa_timerInterval = setInterval(update, 1000);
}

function _stop2FATimer() {
    if (_2fa_timerInterval) { clearInterval(_2fa_timerInterval); _2fa_timerInterval = null; }
}

function cancelar2FA() {
    _stop2FATimer();
    _2fa_pendingAction = null;
    cerrarModal('modal-2fa');
    // Revert role selector if was switching
    const sel = document.getElementById('active-role');
    if (sel && state.activeRole !== 'Bibliotecario') sel.value = state.activeRole;
}

function toggle2FAQRCode() {
    const container = document.getElementById('twofa-qr-container');
    const label = document.getElementById('twofa-qr-toggle-label');
    if (!container) return;
    const isHidden = container.classList.contains('hidden');
    container.classList.toggle('hidden');
    if (label) label.textContent = isHidden ? 'Ocultar Código QR' : 'Ver Código QR para Vincular App Móvil';
}

function autoFill2FACode() {
    apiFetch('/api/2fa/status').then(r => {
        if (r.success) {
            const code = r.data.current_code;
            for (let i = 0; i < 6; i++) {
                const inp = document.getElementById(`otp-${i}`);
                if (inp) inp.value = code[i] || '';
            }
        }
    }).catch(() => {});
}

async function enviarVerificacion2FA() {
    const code = Array.from({ length: 6 }, (_, i) => {
        const inp = document.getElementById(`otp-${i}`);
        return inp ? inp.value : '';
    }).join('');

    const btn = document.getElementById('btn-submit-2fa');
    if (btn) { btn.disabled = true; btn.textContent = 'Verificando...'; }

    try {
        const res = await apiFetch('/api/2fa/verify', {
            method: 'POST',
            body: { code }
        });
        if (res.success) {
            _stop2FATimer();
            cerrarModal('modal-2fa');
            showToast('Acceso Autorizado', '2FA verificado correctamente.', 'success');
            if (_2fa_pendingAction) {
                const action = _2fa_pendingAction;
                _2fa_pendingAction = null;
                action();
            }
        } else {
            const errEl = document.getElementById('twofa-error-msg');
            if (errEl) { errEl.textContent = res.error || 'Código inválido. Intenta de nuevo.'; errEl.classList.remove('hidden'); }
            for (let i = 0; i < 6; i++) {
                const inp = document.getElementById(`otp-${i}`);
                if (inp) { inp.value = ''; inp.classList.add('is-invalid'); }
            }
            const first = document.getElementById('otp-0');
            if (first) first.focus();
        }
    } catch(e) {
        const errEl = document.getElementById('twofa-error-msg');
        if (errEl) { errEl.textContent = 'Error de conexión con el servidor.'; errEl.classList.remove('hidden'); }
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 12l2 2 4-4"/><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> Verificar y Acceder`;
        }
    }
}

function init2FAInputs() {
    for (let i = 0; i < 6; i++) {
        const inp = document.getElementById(`otp-${i}`);
        if (!inp) continue;
        inp.addEventListener('keydown', e => {
            if (e.key === 'Backspace' && !inp.value && i > 0) {
                document.getElementById(`otp-${i - 1}`).focus();
            }
            if (e.key === 'Enter') enviarVerificacion2FA();
        });
        inp.addEventListener('input', () => {
            inp.value = inp.value.replace(/\D/g, '').slice(-1);
            inp.classList.remove('is-invalid');
            if (inp.value && i < 5) document.getElementById(`otp-${i + 1}`).focus();
        });
        inp.addEventListener('paste', e => {
            const paste = (e.clipboardData.getData('text') || '').replace(/\D/g, '');
            if (paste.length >= 6) {
                for (let j = 0; j < 6; j++) {
                    const box = document.getElementById(`otp-${j}`);
                    if (box) box.value = paste[j] || '';
                }
                e.preventDefault();
                document.getElementById('otp-5').focus();
            }
        });
    }
}

function actualizarPermisosInterfaz() {
    const esBibliotecario = (state.activeRole === 'Bibliotecario');
    const adminElements = document.querySelectorAll('.admin-only');
    adminElements.forEach(el => {
        el.style.display = esBibliotecario ? '' : 'none';
    });

    renderCatalogo();
    renderClientes();
}

// ==========================================================
// NAVEGACIÓN ENTRE PESTAÑAS (TABS)
// ==========================================================
function switchTab(tabId) {
    document.querySelectorAll('.tab-btn, .nav-item').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.view-panel').forEach(panel => panel.classList.remove('active'));

    const btn = document.getElementById(`tab-btn-${tabId}`);
    const panel = document.getElementById(`view-${tabId}`);

    if (btn && panel) {
        btn.classList.add('active');
        panel.classList.add('active');
    }

    // Sincronizar título en la barra superior
    const titulos = {
        catalogo: 'Catálogo de Obras',
        prestamos: 'Control de Préstamos y Devoluciones',
        ventas: 'Ventas de Libros',
        clientes: 'Directorio de Usuarios y Clientes',
        reportes: 'Centro de Reportes Oficiales'
    };
    const titleEl = document.getElementById('topbar-view-title');
    if (titleEl && titulos[tabId]) {
        titleEl.textContent = titulos[tabId];
    }

    // Refrescar al entrar si es necesario
    if (tabId === 'catalogo') renderCatalogo();
    if (tabId === 'prestamos') renderPrestamos();
    if (tabId === 'ventas') renderVentas();
    if (tabId === 'clientes') renderClientes();
}

// ==========================================================
// RENDERIZADO: CATÁLOGO Y GÉNEROS LITERARIOS
// ==========================================================
function renderGenerosChips() {
    const container = document.getElementById('genre-chips');
    if (!container) return;

    // Calcular cantidad de libros por género
    const counts = { todos: state.libros.length };
    state.libros.forEach(l => {
        const g = l.genero || 'General';
        counts[g] = (counts[g] || 0) + 1;
    });

    let html = `
        <button class="genre-chip ${state.selectedGenre === 'todos' ? 'active' : ''}" onclick="seleccionarGenero('todos')">
            <span>Todos los Géneros</span>
            <span class="chip-count">${counts.todos}</span>
        </button>
    `;

    state.generos.forEach(g => {
        const count = counts[g] || 0;
        const isActive = (state.selectedGenre.toLowerCase() === g.toLowerCase());
        html += `
            <button class="genre-chip ${isActive ? 'active' : ''}" onclick="seleccionarGenero('${escapeHtml(g)}')">
                <span>${escapeHtml(g)}</span>
                <span class="chip-count">${count}</span>
            </button>
        `;
    });

    container.innerHTML = html;
}

function seleccionarGenero(genero) {
    state.selectedGenre = genero;
    renderGenerosChips();
    renderCatalogo();
}

function filtrarCatalogo() {
    const input = document.getElementById('catalogo-search');
    state.catalogSearchQuery = input ? input.value.trim().toLowerCase() : '';
    renderCatalogo();
}

function limpiarBusquedaCatalogo() {
    state.selectedGenre = 'todos';
    state.catalogSearchQuery = '';
    const input = document.getElementById('catalogo-search');
    if (input) input.value = '';
    renderGenerosChips();
    renderCatalogo();
}

function setCatalogViewMode(mode) {
    state.catalogViewMode = mode;
    document.getElementById('btn-view-cards').classList.toggle('active', mode === 'cards');
    document.getElementById('btn-view-table').classList.toggle('active', mode === 'table');
    
    document.getElementById('books-grid').classList.toggle('hidden', mode !== 'cards');
    document.getElementById('books-table-wrapper').classList.toggle('hidden', mode !== 'table');
}

function renderCatalogo() {
    const grid = document.getElementById('books-grid');
    const tableBody = document.getElementById('books-table-body');
    const emptyState = document.getElementById('catalogo-empty');

    const librosFiltrados = state.libros.filter(l => {
        const coincideGenero = (state.selectedGenre === 'todos') || 
            (l.genero && l.genero.toLowerCase() === state.selectedGenre.toLowerCase());

        const q = state.catalogSearchQuery;
        const coincideQuery = !q || 
            l.titulo.toLowerCase().includes(q) ||
            l.autor.toLowerCase().includes(q) ||
            l.isbn.toLowerCase().includes(q) ||
            (l.genero && l.genero.toLowerCase().includes(q));

        return coincideGenero && coincideQuery;
    });

    if (librosFiltrados.length === 0) {
        grid.innerHTML = '';
        tableBody.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }
    emptyState.classList.add('hidden');

    const esBibliotecario = (state.activeRole === 'Bibliotecario');
    const esComprador = (state.activeRole === 'Comprador');
    const esEstudiante = (state.activeRole === 'Estudiante');

    // 1. Vista en tarjetas modernas
    grid.innerHTML = librosFiltrados.map(l => {
        const disponible = (l.stock > 0);
        const portadaHtml = l.portada ? `
            <img src="${escapeHtml(l.portada)}" alt="${escapeHtml(l.titulo)}" class="book-cover-img" loading="lazy" onerror="renderFallbackCover(this, '${escapeHtml(l.titulo)}', '${escapeHtml(l.autor)}')">
        ` : `
            <div class="book-cover-fallback">
                <div class="fallback-icon">
                    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/>
                        <path d="M6 6h10M6 10h10M6 14h6"/>
                    </svg>
                </div>
                <div class="fallback-title">${escapeHtml(l.titulo)}</div>
                <div class="fallback-author">${escapeHtml(l.autor)}</div>
            </div>
        `;

        return `
            <div class="book-card">
                <div class="book-cover-wrapper">
                    <div class="book-floating-badges">
                        <span class="badge-genre">${escapeHtml(l.genero || 'General')}</span>
                        <span class="stock-pill ${disponible ? 'stock-pill-ok' : 'stock-pill-none'}">
                            <span class="stock-dot"></span>
                            ${disponible ? `${l.stock} en stock` : 'Agotado'}
                        </span>
                    </div>
                    ${portadaHtml}
                    <div class="cover-gradient-overlay"></div>
                </div>

                <div class="book-card-body">
                    <div class="book-info-top">
                        <div class="book-meta-row">
                            <span class="book-card-author">
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                                ${escapeHtml(l.autor)}
                            </span>
                            <span class="book-card-isbn">ISBN: ${escapeHtml(l.isbn)}</span>
                        </div>
                        <h3 class="book-card-title" title="${escapeHtml(l.titulo)}">${escapeHtml(l.titulo)}</h3>
                        <p class="book-card-synopsis">${escapeHtml(l.sinopsis || 'Obra clásica de la biblioteca, disponible para lectura o préstamo.')}</p>
                    </div>

                    <div class="book-info-bottom">
                        <div class="book-prices-card">
                            <div class="price-block">
                                <span class="price-sub">VENTA</span>
                                <span class="price-val val-emerald">Lps. ${l.precio_venta.toFixed(2)}</span>
                            </div>
                            <div class="price-divider"></div>
                            <div class="price-block">
                                <span class="price-sub">ALQUILER</span>
                                <span class="price-val val-purple">Lps. ${l.precio_prestamo.toFixed(2)}</span>
                            </div>
                        </div>

                        <div class="book-card-actions">
                            <button class="btn btn-outline btn-sm btn-ficha" onclick="verDetalleLibro('${escapeHtml(l.isbn)}')">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                                Ficha
                            </button>

                            ${disponible ? `
                                <button class="btn btn-purple btn-sm" onclick="iniciarPrestamoPara('${escapeHtml(l.isbn)}')">
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                                    Prestar
                                </button>
                                <button class="btn btn-emerald btn-sm" onclick="iniciarVentaPara('${escapeHtml(l.isbn)}')">
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
                                    Vender
                                </button>
                            ` : `
                                <button class="btn btn-disabled btn-sm" disabled>Sin Stock</button>
                            `}

                            ${esBibliotecario ? `
                                <button class="btn btn-icon-sm" onclick="abrirModalEditarLibro('${escapeHtml(l.isbn)}')" title="Editar libro">✎</button>
                                <button class="btn btn-icon-sm btn-icon-danger" onclick="confirmarEliminarLibro('${escapeHtml(l.isbn)}', '${escapeHtml(l.titulo)}')" title="Eliminar libro">🗑</button>
                            ` : ''}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    // 2. Vista en tabla (con miniaturas de portada auténticas)
    tableBody.innerHTML = librosFiltrados.map(l => {
        const disponible = (l.stock > 0);
        return `
            <tr>
                <td class="table-cover-cell">
                    <img src="${escapeHtml(l.portada || '')}" alt="${escapeHtml(l.titulo)}" class="table-thumb" loading="lazy" onerror="renderFallbackCover(this, '${escapeHtml(l.titulo)}', '')">
                </td>
                <td><code class="isbn-badge">${escapeHtml(l.isbn)}</code></td>
                <td>
                    <strong class="table-book-title">${escapeHtml(l.titulo)}</strong>
                </td>
                <td class="table-author-cell">${escapeHtml(l.autor)}</td>
                <td><span class="badge-genre">${escapeHtml(l.genero || 'General')}</span></td>
                <td><span class="table-price val-emerald">Lps. ${l.precio_venta.toFixed(2)}</span></td>
                <td><span class="table-price val-purple">Lps. ${l.precio_prestamo.toFixed(2)}</span></td>
                <td><strong class="stock-num">${l.stock}</strong></td>
                <td>
                    ${disponible 
                        ? `<span class="badge badge-success"><span class="stock-dot"></span>Disponible</span>` 
                        : `<span class="badge badge-danger">✕ Agotado</span>`}
                </td>
                <td class="text-right">
                    <div style="display: inline-flex; gap: 5px;">
                        <button class="btn btn-outline btn-sm" onclick="verDetalleLibro('${escapeHtml(l.isbn)}')">Ficha</button>
                        ${disponible ? `
                            <button class="btn btn-purple btn-sm" onclick="iniciarPrestamoPara('${escapeHtml(l.isbn)}')">Prestar</button>
                            <button class="btn btn-emerald btn-sm" onclick="iniciarVentaPara('${escapeHtml(l.isbn)}')">Vender</button>
                        ` : ''}
                        ${esBibliotecario ? `
                            <button class="btn btn-icon-sm" onclick="abrirModalEditarLibro('${escapeHtml(l.isbn)}')">✎</button>
                            <button class="btn btn-icon-sm btn-icon-danger" onclick="confirmarEliminarLibro('${escapeHtml(l.isbn)}', '${escapeHtml(l.titulo)}')">🗑</button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');

    poblarSelectoresLibros();
}

// ==========================================================
// RENDERIZADO: PRÉSTAMOS Y DEVOLUCIONES
// ==========================================================
function renderPrestamos() {
    const tableBody = document.getElementById('prestamos-table-body');
    const emptyState = document.getElementById('prestamos-empty');
    const searchInput = document.getElementById('prestamos-search');
    const filterStatus = document.getElementById('prestamos-filter-status');

    const q = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const status = filterStatus ? filterStatus.value : 'todos';

    const prestamosFiltrados = state.prestamos.filter(p => {
        const coincideStatus = (status === 'todos') ||
            (status === 'activos' && p.devuelto === 'No') ||
            (status === 'devueltos' && p.devuelto === 'Sí');

        const coincideQ = !q ||
            p.cliente.toLowerCase().includes(q) ||
            p.libro.toLowerCase().includes(q) ||
            p.fecha_prestamo.includes(q) ||
            p.fecha_devolucion.includes(q);

        return coincideStatus && coincideQ;
    });

    if (prestamosFiltrados.length === 0) {
        tableBody.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }
    emptyState.classList.add('hidden');

    tableBody.innerHTML = prestamosFiltrados.map(p => {
        const esDevuelto = (p.devuelto === 'Sí');
        const estadoBadge = esDevuelto
            ? `<span class="badge badge-success">Devuelto</span>`
            : (p.vencido 
                ? `<span class="badge badge-danger">Vencido</span>` 
                : `<span class="badge badge-warning">En Alquiler</span>`);

        return `
            <tr>
                <td><strong>#${p.id_prestamo}</strong></td>
                <td>${escapeHtml(p.fecha_prestamo)}</td>
                <td><strong>${escapeHtml(p.fecha_devolucion)}</strong></td>
                <td>${escapeHtml(p.cliente)}</td>
                <td>${escapeHtml(p.libro)}</td>
                <td><span class="badge ${esDevuelto ? 'badge-success' : 'badge-danger'}">${p.devuelto}</span></td>
                <td>${estadoBadge}</td>
                <td class="text-right">
                    ${!esDevuelto ? `
                        <button class="btn btn-primary btn-sm" onclick="devolverPrestamo(${p.id_prestamo})">
                            Devolver Libro
                        </button>
                    ` : `<span class="text-muted" style="font-size:0.8rem;">Entregado ✓</span>`}
                </td>
            </tr>
        `;
    }).join('');
}

async function devolverPrestamo(idPrestamo) {
    try {
        const res = await apiFetch(`/api/prestamos/${idPrestamo}/devolver`, { method: 'POST' });
        if (res.success) {
            showToast('Devolución Exitosa', res.message, 'success');
            await Promise.all([cargarPrestamos(), cargarLibros(), cargarEstadisticas()]);
        }
    } catch (err) {
        showToast('Error en Devolución', err.message, 'error');
    }
}

// ==========================================================
// RENDERIZADO: VENTAS
// ==========================================================
function renderVentas() {
    const tableBody = document.getElementById('ventas-table-body');
    const emptyState = document.getElementById('ventas-empty');
    const searchInput = document.getElementById('ventas-search');

    const q = searchInput ? searchInput.value.trim().toLowerCase() : '';

    const ventasFiltradas = state.ventas.filter(v => {
        return !q ||
            v.cliente.toLowerCase().includes(q) ||
            v.libro.toLowerCase().includes(q) ||
            v.fecha.includes(q) ||
            String(v.id_venta).includes(q);
    });

    if (ventasFiltradas.length === 0) {
        tableBody.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }
    emptyState.classList.add('hidden');

    tableBody.innerHTML = ventasFiltradas.map(v => {
        return `
            <tr>
                <td><strong>#${v.id_venta}</strong></td>
                <td>${escapeHtml(v.fecha)}</td>
                <td>${escapeHtml(v.cliente)}</td>
                <td>${escapeHtml(v.libro)}</td>
                <td class="text-center"><span class="badge badge-primary">${v.cantidad} ejemplar(es)</span></td>
                <td class="text-right"><strong>Lps. ${v.total.toFixed(2)}</strong></td>
                <td class="text-right">
                    <button class="btn btn-outline btn-sm" onclick="imprimirRecibo(${v.id_venta})">
                        Recibo
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

function imprimirRecibo(idVenta) {
    const venta = state.ventas.find(v => v.id_venta === idVenta);
    if (!venta) return;

    const reciboWindow = window.open('', '_blank', 'width=450,height=600');
    reciboWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Comprobante de Venta #${venta.id_venta}</title>
            <style>
                body { font-family: monospace; padding: 20px; font-size: 13px; line-height: 1.4; }
                .center { text-align: center; }
                .divider { border-bottom: 1px dashed #000; margin: 10px 0; }
                .row { display: flex; justify-content: space-between; }
                .total { font-size: 16px; font-weight: bold; margin-top: 10px; }
                .footer { font-size: 10px; margin-top: 25px; text-align: center; color: #555; }
            </style>
        </head>
        <body>
            <div class="center">
                <h2>BIBLIOTECA CALIXO</h2>
                <p>Comprobante de Venta Digital</p>
                <p>Fecha: ${venta.fecha}</p>
            </div>
            <div class="divider"></div>
            <p><strong>Venta #:</strong> ${venta.id_venta}</p>
            <p><strong>Cliente:</strong> ${venta.cliente}</p>
            <p><strong>ID Cliente:</strong> ${venta.cliente_id || 'N/A'}</p>
            <div class="divider"></div>
            <div class="row">
                <span>Libro:</span>
                <span><strong>${venta.libro}</strong></span>
            </div>
            <div class="row">
                <span>Cantidad:</span>
                <span>${venta.cantidad}</span>
            </div>
            <div class="divider"></div>
            <div class="row total">
                <span>TOTAL COBRADO:</span>
                <span>Lps. ${venta.total.toFixed(2)}</span>
            </div>
            <div class="divider"></div>
            <div class="footer">
                <p>¡Gracias por apoyar el fomento de la lectura!</p>
                <p>Sistema Automatizado Biblioteca Calixo</p>
            </div>
            <script>
                window.onload = function() { window.print(); };
            </script>
        </body>
        </html>
    `);
    reciboWindow.document.close();
}

// ==========================================================
// RENDERIZADO: CLIENTES Y ROLES
// ==========================================================
function renderClientes() {
    const tableBody = document.getElementById('clientes-table-body');
    const emptyState = document.getElementById('clientes-empty');
    const searchInput = document.getElementById('clientes-search');
    const roleFilter = document.getElementById('clientes-filter-rol');

    const q = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const rol = roleFilter ? roleFilter.value : 'todos';

    const clientesFiltrados = state.clientes.filter(c => {
        const coincideRol = (rol === 'todos') || (c.rol && c.rol.toLowerCase() === rol.toLowerCase());
        const coincideQ = !q ||
            c.nombre.toLowerCase().includes(q) ||
            c.id.toLowerCase().includes(q) ||
            c.correo.toLowerCase().includes(q) ||
            c.telefono.includes(q);

        return coincideRol && coincideQ;
    });

    if (clientesFiltrados.length === 0) {
        tableBody.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }
    emptyState.classList.add('hidden');

    const esBibliotecario = (state.activeRole === 'Bibliotecario');

    tableBody.innerHTML = clientesFiltrados.map(c => {
        let badgeColor = 'badge-primary';
        if (c.rol === 'Estudiante') badgeColor = 'badge-purple';
        if (c.rol === 'Comprador') badgeColor = 'badge-success';
        if (c.rol === 'Bibliotecario') badgeColor = 'badge-danger';

        return `
            <tr>
                <td><code>${escapeHtml(c.id)}</code></td>
                <td><strong>${escapeHtml(c.nombre)}</strong></td>
                <td><span class="badge ${badgeColor}">${escapeHtml(c.rol || 'Lector')}</span></td>
                <td>${escapeHtml(c.correo)}</td>
                <td>${escapeHtml(c.telefono)}</td>
                <td>${escapeHtml(c.direccion || 'Sin dirección registrada')}</td>
                <td class="text-right admin-only">
                    ${esBibliotecario ? `
                        <button class="btn btn-outline btn-sm" onclick="abrirModalEditarCliente('${escapeHtml(c.id)}')">✎</button>
                        <button class="btn btn-outline-danger btn-sm" onclick="confirmarEliminarCliente('${escapeHtml(c.id)}', '${escapeHtml(c.nombre)}')">🗑</button>
                    ` : ''}
                </td>
            </tr>
        `;
    }).join('');

    poblarSelectoresClientes();
}

function filtrarClientes() {
    renderClientes();
}

// ==========================================================
// POBLAR SELECTORES DINÁMICOS EN MODALES
// ==========================================================
function poblarSelectoresClientes() {
    const prestamoSel = document.getElementById('prestamo-cliente');
    const ventaSel = document.getElementById('venta-cliente');

    const options = state.clientes.map(c => {
        return `<option value="${escapeHtml(c.id)}">${escapeHtml(c.nombre)} (${escapeHtml(c.rol)})</option>`;
    }).join('');

    if (prestamoSel) prestamoSel.innerHTML = options;
    if (ventaSel) ventaSel.innerHTML = options;
}

function poblarSelectoresLibros() {
    const prestamoSel = document.getElementById('prestamo-libro');
    const ventaSel = document.getElementById('venta-libro');

    const options = state.libros.map(l => {
        const disponible = (l.stock > 0);
        return `<option value="${escapeHtml(l.isbn)}" ${!disponible ? 'disabled' : ''}>
            ${escapeHtml(l.titulo)} - Stock: ${l.stock} (Venta: Lps. ${l.precio_venta} | Alquiler: Lps. ${l.precio_prestamo})
        </option>`;
    }).join('');

    if (prestamoSel) prestamoSel.innerHTML = options;
    if (ventaSel) ventaSel.innerHTML = options;

    actualizarInfoPrestamo();
    actualizarCalculoVenta();
}

// ==========================================================
// MODAL & OPERACIONES: LIBROS (CRUD CON VALIDACIÓN RIGUROSA)
// ==========================================================
function abrirModalLibro() {
    requerir2FA(() => {
        state.editingBookIsbn = null;
        document.getElementById('modal-libro-title').textContent = 'Registrar Nuevo Libro';
        document.getElementById('form-libro').reset();
        document.getElementById('libro-isbn').disabled = false;
        document.getElementById('libro-portada').value = '';
        document.getElementById('modal-libro-alert').classList.add('hidden');
        limpiarValidacionesFormulario('form-libro');
        abrirModal('modal-libro');
    });
}

function abrirModalEditarLibro(isbn) {
    requerir2FA(() => {
        const libro = state.libros.find(l => l.isbn === isbn);
        if (!libro) return;

        state.editingBookIsbn = isbn;
        document.getElementById('modal-libro-title').textContent = `Editar Libro: ${libro.titulo}`;

        document.getElementById('libro-isbn').value = libro.isbn;
        document.getElementById('libro-isbn').disabled = true; // No modificar clave primaria
        document.getElementById('libro-titulo').value = libro.titulo;
        document.getElementById('libro-autor').value = libro.autor;
        document.getElementById('libro-genero').value = libro.genero;
        document.getElementById('libro-precio-venta').value = libro.precio_venta;
        document.getElementById('libro-precio-prestamo').value = libro.precio_prestamo;
        document.getElementById('libro-stock').value = libro.stock;
        document.getElementById('libro-portada').value = libro.portada || '';
        document.getElementById('libro-sinopsis').value = libro.sinopsis || '';

        document.getElementById('modal-libro-alert').classList.add('hidden');
        limpiarValidacionesFormulario('form-libro');
        abrirModal('modal-libro');
    });
}

async function guardarLibro(e) {
    e.preventDefault();
    const alertBox = document.getElementById('modal-libro-alert');
    alertBox.classList.add('hidden');
    limpiarValidacionesFormulario('form-libro');

    const isbn = document.getElementById('libro-isbn').value.trim();
    const titulo = document.getElementById('libro-titulo').value.trim();
    const autor = document.getElementById('libro-autor').value.trim();
    const genero = document.getElementById('libro-genero').value.trim();
    const precioVenta = parseFloat(document.getElementById('libro-precio-venta').value);
    const precioPrestamo = parseFloat(document.getElementById('libro-precio-prestamo').value);
    const stock = parseInt(document.getElementById('libro-stock').value, 10);
    const portada = document.getElementById('libro-portada').value.trim();
    const sinopsis = document.getElementById('libro-sinopsis').value.trim();

    // 1. Validaciones en cliente (criterios de evaluación)
    if (!isbn) {
        mostrarErrorModal(alertBox, 'libro-isbn', 'El ISBN es un campo obligatorio y no puede estar vacío.');
        return;
    }
    if (!titulo) {
        mostrarErrorModal(alertBox, 'libro-titulo', 'El título del libro no puede estar vacío.');
        return;
    }
    if (!autor) {
        mostrarErrorModal(alertBox, 'libro-autor', 'El nombre del autor es obligatorio.');
        return;
    }
    if (!genero) {
        mostrarErrorModal(alertBox, 'libro-genero', 'El género literario es obligatorio para la catalogación.');
        return;
    }
    if (isNaN(precioVenta) || precioVenta <= 0) {
        mostrarErrorModal(alertBox, 'libro-precio-venta', 'El precio de venta debe ser un número positivo mayor a 0.');
        return;
    }
    if (isNaN(precioPrestamo) || precioPrestamo <= 0) {
        mostrarErrorModal(alertBox, 'libro-precio-prestamo', 'El precio de préstamo debe ser un número positivo mayor a 0.');
        return;
    }
    if (isNaN(stock) || stock < 0) {
        mostrarErrorModal(alertBox, 'libro-stock', 'El stock no puede ser un valor negativo.');
        return;
    }

    // Verificar duplicado si es nuevo registro
    if (!state.editingBookIsbn) {
        const existe = state.libros.some(l => l.isbn.toLowerCase() === isbn.toLowerCase());
        if (existe) {
            mostrarErrorModal(alertBox, 'libro-isbn', `Registro duplicado: Ya existe un libro con el ISBN '${isbn}'.`);
            return;
        }
    }

    const payload = {
        isbn,
        titulo,
        autor,
        genero,
        precio_venta: precioVenta,
        precio_prestamo: precioPrestamo,
        stock,
        sinopsis,
        portada
    };

    try {
        let res;
        if (state.editingBookIsbn) {
            res = await apiFetch(`/api/libros/${encodeURIComponent(state.editingBookIsbn)}`, {
                method: 'PUT',
                body: payload
            });
        } else {
            res = await apiFetch('/api/libros', {
                method: 'POST',
                body: payload
            });
        }

        if (res.success) {
            showToast('Libro Guardado', res.message, 'success');
            cerrarModal('modal-libro');
            await Promise.all([cargarLibros(), cargarGeneros(), cargarEstadisticas()]);
        }
    } catch (err) {
        mostrarErrorModal(alertBox, null, err.message);
    }
}

function confirmarEliminarLibro(isbn, titulo) {
    abrirModalConfirmacion(
        'Eliminar Libro del Catálogo',
        `¿Confirmas que deseas eliminar permanentemente el libro "${titulo}" (ISBN: ${isbn})?`,
        async () => {
            try {
                const res = await apiFetch(`/api/libros/${encodeURIComponent(isbn)}`, { method: 'DELETE' });
                if (res.success) {
                    showToast('Libro Eliminado', res.message, 'success');
                    await Promise.all([cargarLibros(), cargarGeneros(), cargarEstadisticas()]);
                }
            } catch (err) {
                showToast('Error al Eliminar', err.message, 'error');
            }
        }
    );
}

// ==========================================================
// MODAL & OPERACIONES: CLIENTES (CRUD CON VALIDACIÓN RIGUROSA)
// ==========================================================
function abrirModalCliente() {
    state.editingClientId = null;
    document.getElementById('modal-cliente-title').textContent = 'Registrar Nuevo Cliente';
    document.getElementById('form-cliente').reset();
    document.getElementById('cliente-id').disabled = false;
    document.getElementById('modal-cliente-alert').classList.add('hidden');
    limpiarValidacionesFormulario('form-cliente');
    abrirModal('modal-cliente');
}

function abrirModalEditarCliente(cid) {
    const cliente = state.clientes.find(c => c.id === cid);
    if (!cliente) return;

    state.editingClientId = cid;
    document.getElementById('modal-cliente-title').textContent = `Editar Cliente: ${cliente.nombre}`;
    
    document.getElementById('cliente-id').value = cliente.id;
    document.getElementById('cliente-id').disabled = true;
    document.getElementById('cliente-nombre').value = cliente.nombre;
    document.getElementById('cliente-correo').value = cliente.correo;
    document.getElementById('cliente-telefono').value = cliente.telefono;
    document.getElementById('cliente-direccion').value = cliente.direccion || '';
    document.getElementById('cliente-rol').value = cliente.rol || 'Lector';

    document.getElementById('modal-cliente-alert').classList.add('hidden');
    limpiarValidacionesFormulario('form-cliente');
    abrirModal('modal-cliente');
}

async function guardarCliente(e) {
    e.preventDefault();
    const alertBox = document.getElementById('modal-cliente-alert');
    alertBox.classList.add('hidden');
    limpiarValidacionesFormulario('form-cliente');

    const id = document.getElementById('cliente-id').value.trim();
    const nombre = document.getElementById('cliente-nombre').value.trim();
    const correo = document.getElementById('cliente-correo').value.trim();
    const telefono = document.getElementById('cliente-telefono').value.trim();
    const direccion = document.getElementById('cliente-direccion').value.trim();
    const rol = document.getElementById('cliente-rol').value;

    // 1. Validaciones requeridas de la rúbrica
    if (!id) {
        mostrarErrorModal(alertBox, 'cliente-id', 'El número de identidad / ID no puede estar vacío.');
        return;
    }
    if (!nombre) {
        mostrarErrorModal(alertBox, 'cliente-nombre', 'El nombre completo del cliente es obligatorio.');
        return;
    }
    if (!correo) {
        mostrarErrorModal(alertBox, 'cliente-correo', 'El correo electrónico es un campo obligatorio.');
        return;
    }
    
    // Validación estricta de formato de correo
    const emailRegex = /^[\w\.-]+@([\w-]+\.)+[\w-]{2,4}$/;
    if (!emailRegex.test(correo)) {
        mostrarErrorModal(alertBox, 'cliente-correo', `El correo electrónico '${correo}' no tiene un formato válido (ejemplo: usuario@correo.com).`);
        return;
    }

    if (!telefono) {
        mostrarErrorModal(alertBox, 'cliente-telefono', 'El número de teléfono es obligatorio.');
        return;
    }

    // Verificar duplicado si es nuevo
    if (!state.editingClientId) {
        const existe = state.clientes.some(c => c.id.toLowerCase() === id.toLowerCase());
        if (existe) {
            mostrarErrorModal(alertBox, 'cliente-id', `Registro duplicado: Ya existe un cliente con el documento ID '${id}'.`);
            return;
        }
    }

    const payload = { id, nombre, correo, telefono, direccion, rol };

    try {
        let res;
        if (state.editingClientId) {
            res = await apiFetch(`/api/clientes/${encodeURIComponent(state.editingClientId)}`, {
                method: 'PUT',
                body: payload
            });
        } else {
            res = await apiFetch('/api/clientes', {
                method: 'POST',
                body: payload
            });
        }

        if (res.success) {
            showToast('Cliente Guardado', res.message, 'success');
            cerrarModal('modal-cliente');
            await Promise.all([cargarClientes(), cargarEstadisticas()]);
        }
    } catch (err) {
        mostrarErrorModal(alertBox, null, err.message);
    }
}

function confirmarEliminarCliente(cid, nombre) {
    abrirModalConfirmacion(
        'Eliminar Cliente',
        `¿Confirmas que deseas eliminar al usuario "${nombre}" (ID: ${cid})?`,
        async () => {
            try {
                const res = await apiFetch(`/api/clientes/${encodeURIComponent(cid)}`, { method: 'DELETE' });
                if (res.success) {
                    showToast('Cliente Eliminado', res.message, 'success');
                    await Promise.all([cargarClientes(), cargarEstadisticas()]);
                }
            } catch (err) {
                showToast('Error al Eliminar', err.message, 'error');
            }
        }
    );
}

// ==========================================================
// MODAL & OPERACIONES: PRÉSTAMOS
// ==========================================================
function abrirModalPrestamo() {
    document.getElementById('modal-prestamo-alert').classList.add('hidden');
    actualizarInfoPrestamo();
    abrirModal('modal-prestamo');
}

function iniciarPrestamoPara(isbn) {
    const sel = document.getElementById('prestamo-libro');
    if (sel) sel.value = isbn;
    abrirModalPrestamo();
}

function actualizarInfoPrestamo() {
    const libroIsbn = document.getElementById('prestamo-libro')?.value;
    const dias = parseInt(document.getElementById('prestamo-dias')?.value || 7, 10);
    const libro = state.libros.find(l => l.isbn === libroIsbn);

    if (libro) {
        document.getElementById('prestamo-costo-unitario').textContent = `Lps. ${libro.precio_prestamo.toFixed(2)}`;
        document.getElementById('prestamo-stock-actual').textContent = `${libro.stock} unidad(es)`;
    }

    const fechaHoy = new Date();
    fechaHoy.setDate(fechaHoy.getDate() + (isNaN(dias) ? 7 : dias));
    const d = String(fechaHoy.getDate()).padStart(2, '0');
    const m = String(fechaHoy.getMonth() + 1).padStart(2, '0');
    const y = String(fechaHoy.getFullYear()).slice(-2);
    document.getElementById('prestamo-fecha-estimada').value = `${d}/${m}/${y}`;
}

async function guardarPrestamo(e) {
    e.preventDefault();
    const alertBox = document.getElementById('modal-prestamo-alert');
    alertBox.classList.add('hidden');

    const clienteId = document.getElementById('prestamo-cliente').value;
    const isbn = document.getElementById('prestamo-libro').value;
    const dias = parseInt(document.getElementById('prestamo-dias').value, 10);

    if (!clienteId) {
        mostrarErrorModal(alertBox, null, 'Debe seleccionar un cliente para el préstamo.');
        return;
    }
    if (!isbn) {
        mostrarErrorModal(alertBox, null, 'Debe seleccionar un libro para prestar.');
        return;
    }
    if (isNaN(dias) || dias <= 0 || dias > 90) {
        mostrarErrorModal(alertBox, null, 'El plazo de días debe estar entre 1 y 90 días.');
        return;
    }

    const libro = state.libros.find(l => l.isbn === isbn);
    if (!libro || libro.stock <= 0) {
        mostrarErrorModal(alertBox, null, 'No hay stock disponible para prestar este libro.');
        return;
    }

    try {
        const res = await apiFetch('/api/prestamos', {
            method: 'POST',
            body: { cliente_id: clienteId, isbn, dias }
        });
        if (res.success) {
            showToast('Préstamo Exitoso', res.message, 'success');
            cerrarModal('modal-prestamo');
            await Promise.all([cargarPrestamos(), cargarLibros(), cargarEstadisticas()]);
        }
    } catch (err) {
        mostrarErrorModal(alertBox, null, err.message);
    }
}

// ==========================================================
// MODAL & OPERACIONES: VENTAS
// ==========================================================
function abrirModalVenta() {
    document.getElementById('modal-venta-alert').classList.add('hidden');
    actualizarCalculoVenta();
    abrirModal('modal-venta');
}

function iniciarVentaPara(isbn) {
    const sel = document.getElementById('venta-libro');
    if (sel) sel.value = isbn;
    abrirModalVenta();
}

function actualizarCalculoVenta() {
    const libroIsbn = document.getElementById('venta-libro')?.value;
    const cantidad = parseInt(document.getElementById('venta-cantidad')?.value || 1, 10);
    const libro = state.libros.find(l => l.isbn === libroIsbn);

    if (libro) {
        document.getElementById('venta-precio-unitario').value = `Lps. ${libro.precio_venta.toFixed(2)}`;
        const total = (isNaN(cantidad) || cantidad <= 0 ? 0 : cantidad) * libro.precio_venta;
        document.getElementById('venta-total-display').textContent = `Lps. ${total.toFixed(2)}`;
    }
}

async function guardarVenta(e) {
    e.preventDefault();
    const alertBox = document.getElementById('modal-venta-alert');
    alertBox.classList.add('hidden');

    const clienteId = document.getElementById('venta-cliente').value;
    const isbn = document.getElementById('venta-libro').value;
    const cantidad = parseInt(document.getElementById('venta-cantidad').value, 10);

    if (!clienteId) {
        mostrarErrorModal(alertBox, null, 'Debe seleccionar un cliente comprador.');
        return;
    }
    if (!isbn) {
        mostrarErrorModal(alertBox, null, 'Debe seleccionar un libro para la venta.');
        return;
    }
    if (isNaN(cantidad) || cantidad <= 0) {
        mostrarErrorModal(alertBox, 'venta-cantidad', 'La cantidad a vender debe ser un número positivo mayor a 0.');
        return;
    }

    const libro = state.libros.find(l => l.isbn === isbn);
    if (!libro) {
        mostrarErrorModal(alertBox, null, 'El libro seleccionado no existe.');
        return;
    }
    if (libro.stock < cantidad) {
        mostrarErrorModal(alertBox, 'venta-cantidad', `Stock insuficiente: Solo quedan ${libro.stock} ejemplar(es) de "${libro.titulo}".`);
        return;
    }

    try {
        const res = await apiFetch('/api/ventas', {
            method: 'POST',
            body: { cliente_id: clienteId, isbn, cantidad }
        });
        if (res.success) {
            showToast('Venta Exitosa', res.message, 'success');
            cerrarModal('modal-venta');
            await Promise.all([cargarVentas(), cargarLibros(), cargarEstadisticas()]);
        }
    } catch (err) {
        mostrarErrorModal(alertBox, null, err.message);
    }
}

// ==========================================================
// DETALLE DE LIBRO (MODAL COMPACTO)
// ==========================================================
function renderFallbackCover(imgElem, titulo, autor) {
    if (!imgElem || !imgElem.parentElement) return;
    const parent = imgElem.parentElement;
    if (parent.querySelector('.book-cover-fallback')) return; // Evitar duplicar
    imgElem.style.display = 'none';
    const fallback = document.createElement('div');
    fallback.className = 'book-cover-fallback';
    fallback.innerHTML = `
        <div class="fallback-icon">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/>
                <path d="M6 6h10M6 10h10M6 14h6"/>
            </svg>
        </div>
        <div class="fallback-title">${escapeHtml(titulo)}</div>
        <div class="fallback-author">${escapeHtml(autor)}</div>
    `;
    parent.appendChild(fallback);
}

function verDetalleLibro(isbn) {
    const libro = state.libros.find(l => l.isbn === isbn);
    if (!libro) return;
    state.selectedBookForDetail = libro;

    document.getElementById('detalle-libro-titulo').textContent = libro.titulo;
    document.getElementById('detalle-libro-genero').textContent = libro.genero || 'General';
    document.getElementById('detalle-libro-autor').textContent = libro.autor;
    document.getElementById('detalle-libro-isbn').textContent = libro.isbn;
    document.getElementById('detalle-libro-venta').textContent = `Lps. ${libro.precio_venta.toFixed(2)}`;
    document.getElementById('detalle-libro-prestamo').textContent = `Lps. ${libro.precio_prestamo.toFixed(2)}`;
    document.getElementById('detalle-libro-stock').textContent = `${libro.stock} ejemplares (${libro.stock > 0 ? 'Disponible' : 'Agotado'})`;
    document.getElementById('detalle-libro-sinopsis').textContent = libro.sinopsis || 'Sin descripción adicional.';

    const coverContainer = document.getElementById('detalle-libro-cover-container');
    if (coverContainer) {
        if (libro.portada) {
            coverContainer.innerHTML = `<img src="${escapeHtml(libro.portada)}" alt="${escapeHtml(libro.titulo)}" class="detail-book-img" onerror="renderFallbackCover(this, '${escapeHtml(libro.titulo)}', '${escapeHtml(libro.autor)}')">`;
        } else {
            coverContainer.innerHTML = `
                <div class="book-cover-fallback">
                    <div class="fallback-icon">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/>
                            <path d="M6 6h10M6 10h10M6 14h6"/>
                        </svg>
                    </div>
                    <div class="fallback-title">${escapeHtml(libro.titulo)}</div>
                    <div class="fallback-author">${escapeHtml(libro.autor)}</div>
                </div>
            `;
        }
    }

    const btnPrestar = document.getElementById('btn-detalle-prestar');
    const btnComprar = document.getElementById('btn-detalle-comprar');
    btnPrestar.disabled = (libro.stock <= 0);
    btnComprar.disabled = (libro.stock <= 0);

    abrirModal('modal-detalle-libro');
}

function prestarDesdeDetalle() {
    if (!state.selectedBookForDetail) return;
    cerrarModal('modal-detalle-libro');
    iniciarPrestamoPara(state.selectedBookForDetail.isbn);
}

function comprarDesdeDetalle() {
    if (!state.selectedBookForDetail) return;
    cerrarModal('modal-detalle-libro');
    iniciarVentaPara(state.selectedBookForDetail.isbn);
}

// ==========================================================
// RESTABLECER DATOS PREDETERMINADOS DEL PROYECTO
// ==========================================================
function restablecerDatos() {
    abrirModalConfirmacion(
        'Restablecer Datos Originales',
        '¿Deseas restaurar la base de datos a los valores predeterminados requeridos (Dune, Juego de Tronos, Andrea Medina, Sophia Cerati)?',
        async () => {
            try {
                const res = await apiFetch('/api/reset', { method: 'POST' });
                if (res.success) {
                    showToast('Sistema Restaurado', res.message, 'success');
                    await cargarTodosLosDatos();
                }
            } catch (err) {
                showToast('Error', err.message, 'error');
            }
        }
    );
}

// ==========================================================
// CONTROLADORES DE MODALES & CONFIRMACIONES
// ==========================================================
function abrirModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('hidden');
}

function cerrarModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('hidden');
}

function cerrarModalClickFuera(e, modalId) {
    if (e.target.id === modalId) {
        cerrarModal(modalId);
    }
}

function abrirModalConfirmacion(titulo, mensaje, onConfirm) {
    document.getElementById('modal-confirm-title').textContent = titulo;
    document.getElementById('modal-confirm-msg').textContent = mensaje;
    
    const btnAccept = document.getElementById('btn-confirm-accept');
    const newBtn = btnAccept.cloneNode(true);
    btnAccept.parentNode.replaceChild(newBtn, btnAccept);

    newBtn.onclick = async () => {
        cerrarModal('modal-confirm');
        await onConfirm();
    };

    abrirModal('modal-confirm');
}

function mostrarErrorModal(alertBox, fieldId, mensaje) {
    if (alertBox) {
        alertBox.textContent = mensaje;
        alertBox.classList.remove('hidden');
    }
    if (fieldId) {
        const input = document.getElementById(fieldId);
        if (input) {
            input.classList.add('is-invalid');
            input.focus();
        }
    }
    showToast('Error de Validación', mensaje, 'error');
}

function limpiarValidacionesFormulario(formId) {
    const form = document.getElementById(formId);
    if (!form) return;
    const invalidInputs = form.querySelectorAll('.is-invalid');
    invalidInputs.forEach(i => i.classList.remove('is-invalid'));
}

// ==========================================================
// SISTEMA DE NOTIFICACIONES TOAST (FEEDBACK VISUAL INMEDIATO)
// ==========================================================
function showToast(title, message, type = 'info', duration = 4000) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    let iconSvg = '';
    if (type === 'success') {
        iconSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>`;
    } else if (type === 'error') {
        iconSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
    } else if (type === 'warning') {
        iconSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
    } else {
        iconSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
    }

    toast.innerHTML = `
        <div style="margin-top: 2px;">${iconSvg}</div>
        <div class="toast-content">
            <div class="toast-title">${escapeHtml(title)}</div>
            <div class="toast-message">${escapeHtml(message)}</div>
        </div>
        <button class="toast-close" onclick="this.parentElement.remove()">&times;</button>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        if (toast.parentElement) {
            toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            setTimeout(() => toast.remove(), 300);
        }
    }, duration);
}

// ==========================================================
// UTILIDADES AUXILIARES
// ==========================================================
function escapeHtml(text) {
    if (!text) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
