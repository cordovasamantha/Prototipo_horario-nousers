export function init() {
  // Conectar botones principales de la vista de horarios
  const btnNewSchedule = document.getElementById('btn-new-schedule');
  if (btnNewSchedule) {
    btnNewSchedule.addEventListener('click', () => window.newSchedule && window.newSchedule());
  }

  const btnSaveSchedule = document.getElementById('btn-save-schedule');
  if (btnSaveSchedule) {
    btnSaveSchedule.addEventListener('click', () => window.saveSchedule && window.saveSchedule());
  }

  const btnCancelEdit = document.getElementById('btn-cancel-edit');
  if (btnCancelEdit) {
    btnCancelEdit.addEventListener('click', () => window.cancelEdit && window.cancelEdit());
  }

  // Filtros de horarios
  const filterCiclo = document.getElementById('filter-ciclo');
  if (filterCiclo) {
    filterCiclo.addEventListener('change', () => window.filterSchedules && window.filterSchedules());
  }

  const filterJornada = document.getElementById('filter-jornada');
  if (filterJornada) {
    filterJornada.addEventListener('change', () => window.filterSchedules && window.filterSchedules());
  }

  const filterPlan = document.getElementById('filter-plan');
  if (filterPlan) {
    filterPlan.addEventListener('change', () => window.filterSchedules && window.filterSchedules());
  }

  const btnClearFilters = document.getElementById('btn-clear-filters');
  if (btnClearFilters) {
    btnClearFilters.addEventListener('click', () => window.clearFilters && window.clearFilters());
  }
}

export function cancelEdit() {
  if (confirm('¿Estás seguro de que quieres cancelar? Se perderán los cambios no guardados.')) {
    window.switchToList && window.switchToList();
  }
}

export function clearFilters() {
  // Limpiar filtros básicos
  const ciclo = document.getElementById('filter-ciclo');
  const jornada = document.getElementById('filter-jornada');
  const plan = document.getElementById('filter-plan');
  
  if (ciclo) ciclo.value = '';
  if (jornada) jornada.value = '';
  if (plan) plan.value = '';
  
  // Actualizar contador y renderizar
  if (window.updateResultsCount && window.state) {
    window.updateResultsCount(window.state.savedSchedules.length, window.state.savedSchedules.length);
  }
  window.renderScheduleList && window.renderScheduleList();
}

// API provisional: delega en legacy mientras migramos lógica
export function newSchedule() { return window.newSchedule && window.newSchedule(); }
export function saveSchedule() { return window.saveSchedule && window.saveSchedule(); }
export function switchToEditor() { return window.switchToEditor && window.switchToEditor(); }
export function switchToList() { return window.switchToList && window.switchToList(); }
export function renderScheduleList() { return window.renderScheduleList && window.renderScheduleList(); }
export function renderScheduleTable() { return window.renderScheduleTable && window.renderScheduleTable(); }
export function generateScheduleName() { return window.generateScheduleName && window.generateScheduleName(); }

export const Schedules = {
  init,
  newSchedule,
  saveSchedule,
  cancelEdit,
  clearFilters,
  switchToEditor,
  switchToList,
  renderScheduleList,
  renderScheduleTable,
  generateScheduleName
};
if (window.App) window.App.register('schedules', Schedules);


