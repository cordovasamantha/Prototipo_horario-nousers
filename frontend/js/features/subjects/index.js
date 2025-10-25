export function init() {
  const btnAddCareer = document.getElementById('btn-add-career');
  if (btnAddCareer) {
    btnAddCareer.addEventListener('click', () => window.openModal && window.openModal('career'));
  }

  const btnAddCycle = document.getElementById('btn-add-cycle');
  if (btnAddCycle) {
    btnAddCycle.addEventListener('click', () => window.openModal && window.openModal('cycle'));
  }

  const btnAddCourse = document.getElementById('btn-add-course');
  if (btnAddCourse) {
    btnAddCourse.addEventListener('click', async () => window.openModal && await window.openModal('course'));
  }

  const btnBackCareersSubjects = document.getElementById('btn-back-careers-subjects');
  if (btnBackCareersSubjects) {
    btnBackCareersSubjects.addEventListener('click', () => window.showCareersSubjectsView && window.showCareersSubjectsView());
  }

  const btnBackCycles = document.getElementById('btn-back-cycles');
  if (btnBackCycles) {
    btnBackCycles.addEventListener('click', () => window.showCyclesView && window.showCyclesView());
  }
}
export const Subjects = { init };
if (window.App) window.App.register('subjects', Subjects);


