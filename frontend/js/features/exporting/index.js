export function init() {
  // Tarjetas principales
  const btnCardBatch = document.getElementById('btn-card-batch');
  if (btnCardBatch) {
    btnCardBatch.addEventListener('click', () => window.switchView && window.switchView('export'));
  }
  const btnCardIndiv = document.getElementById('btn-card-indiv');
  if (btnCardIndiv) {
    btnCardIndiv.addEventListener('click', () => window.switchView && window.switchView('export'));
  }
  const btnCardTeachers = document.getElementById('btn-card-teachers');
  if (btnCardTeachers) {
    btnCardTeachers.addEventListener('click', () => window.switchView && window.switchView('export'));
  }

  // Botones de exportación
  const btnBatch = document.getElementById('btn-export-batch-pdf');
  if (btnBatch) {
    btnBatch.addEventListener('click', () => window.exportBatchPdf && window.exportBatchPdf());
  }
  const btnIndiv = document.getElementById('btn-export-indiv-pdf');
  if (btnIndiv) {
    btnIndiv.addEventListener('click', () => window.exportIndivPdf && window.exportIndivPdf());
  }
  const btnTeachersReport = document.getElementById('btn-export-teachers-report');
  if (btnTeachersReport) {
    btnTeachersReport.addEventListener('click', () => window.exportTeachersReport && window.exportTeachersReport());
  }
}
export const Exporting = { init };
if (window.App) window.App.register('exporting', Exporting);


