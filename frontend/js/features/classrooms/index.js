export function init() {
  const btnAddBuilding = document.getElementById('btn-add-building');
  if (btnAddBuilding) {
    btnAddBuilding.addEventListener('click', () => window.openModal && window.openModal('building'));
  }

  const btnBackBuildings = document.getElementById('btn-back-buildings');
  if (btnBackBuildings) {
    btnBackBuildings.addEventListener('click', () => window.showBuildingsView && window.showBuildingsView());
  }

  const btnAddClassroom = document.getElementById('btn-add-classroom');
  if (btnAddClassroom) {
    btnAddClassroom.addEventListener('click', () => window.openModal && window.openModal('classroom'));
  }
}
export const Classrooms = { init };
if (window.App) window.App.register('classrooms', Classrooms);


