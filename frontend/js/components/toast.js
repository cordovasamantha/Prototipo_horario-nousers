// Componente de Toasts

export function showToast(type, title, message, { timeoutMs = 3000 } = {}) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="toast-icon material-symbols-outlined">${iconFor(type)}</span>
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      <div class="toast-message">${message}</div>
    </div>
    <button class="toast-close" aria-label="Cerrar">✕</button>
  `;

  container.appendChild(toast);

  const remove = () => {
    if (toast && toast.parentNode) toast.parentNode.removeChild(toast);
  };
  const timer = setTimeout(remove, timeoutMs);

  toast.querySelector('.toast-close')?.addEventListener('click', () => {
    clearTimeout(timer);
    remove();
  });
}

function iconFor(type) {
  switch (type) {
    case 'success': return 'check_circle';
    case 'error': return 'error';
    case 'warning': return 'warning';
    default: return 'info';
  }
}

export const Toast = { show: showToast };

// Compatibilidad: si existe una versión legacy, no forzamos; si no, exponemos la nueva
if (!window.showToast) {
  window.showToast = showToast;
}



