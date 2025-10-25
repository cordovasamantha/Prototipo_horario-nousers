// Entrada modular: preserva comportamiento actual cargando script.js
// y expone un registro simple de componentes para migración gradual.

// Bootstrap: cargar el script legacy hasta migrar todo a módulos
import '../script.js';
import { Toast } from './components/toast.js';
import { Sidebar } from './components/sidebar.js';
import { Schedules } from './features/schedules/index.js';
import { Teachers } from './features/teachers/index.js';
import { Classrooms } from './features/classrooms/index.js';
import { Subjects } from './features/subjects/index.js';
import { Exporting } from './features/exporting/index.js';

// Registro de componentes (placeholder)
export const App = {
  components: new Map(),
  register(name, api) {
    this.components.set(name, api);
  },
  get(name) {
    return this.components.get(name);
  }
};

// Exponer globalmente mientras exista código legacy que pueda usar window
window.App = App;

// Inicializar componentes básicos tras DOM
document.addEventListener('DOMContentLoaded', () => {
  Sidebar.init();
  // Registrar por si otros módulos lo necesitan
  App.register('toast', Toast);
  App.register('schedules', Schedules);
  App.register('teachers', Teachers);
  App.register('classrooms', Classrooms);
  App.register('subjects', Subjects);
  App.register('exporting', Exporting);

  // Inicializar features
  Schedules.init?.();
  Teachers.init?.();
  Classrooms.init?.();
  Subjects.init?.();
  Exporting.init?.();
});


