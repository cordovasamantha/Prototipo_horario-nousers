export function init() {
  const btnBackCareers = document.getElementById('btn-back-careers');
  if (btnBackCareers) {
    btnBackCareers.addEventListener('click', () => window.showCareersView && window.showCareersView());
  }

  const btnAddTeacherCareer = document.getElementById('btn-add-teacher-career');
  if (btnAddTeacherCareer) {
    btnAddTeacherCareer.addEventListener('click', async () => window.openModal && await window.openModal('teacher'));
  }
}
export const Teachers = { init };
if (window.App) window.App.register('teachers', Teachers);


