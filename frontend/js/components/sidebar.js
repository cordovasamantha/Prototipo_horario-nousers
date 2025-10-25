// Componente Sidebar: inicializa el toggle y la navegación por vistas

export const Sidebar = {
  init() {
    // Toggle del sidebar
    const toggleBtn = document.getElementById('sidebar-toggle');
    const sidebar = document.getElementById('sidebar');
    if (toggleBtn && sidebar) {
      toggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
      });
    }

    // Navegación por vistas
    const navItems = document.querySelectorAll('.sidebar .nav-item');
    navItems.forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();

        // Activar visualmente
        navItems.forEach(n => n.classList.remove('active'));
        item.classList.add('active');

        // Cambiar vista si existe función global
        const view = item.getAttribute('data-view');
        if (view && typeof window.switchView === 'function') {
          window.switchView(view);
        }
      });
    });
  }
};

// Compatibilidad global por si se requiere desde legacy
if (!window.Sidebar) {
  window.Sidebar = Sidebar;
}


