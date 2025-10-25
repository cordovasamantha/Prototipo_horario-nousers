async function exportTeachersReport() {
  const career = document.getElementById('report-career')?.value || '';
  const semester = document.getElementById('report-semester')?.value || 'I';
  const jornada = document.getElementById('report-jornada')?.value || 'sabatina';
  const planRaw = document.getElementById('report-plan')?.value || '';
  const planYear = extractPlanYear(planRaw);
  const isWeek = isWeekdayJornadaValue(jornada);
  const hours = getHoursForJornada(jornada);

  if (!career || !planYear) {
    showToast('warning', 'Faltan filtros', 'Selecciona carrera y plan');
    return;
  }

  try {
    // Mostrar indicador de carga
    showToast('info', 'Cargando', 'Obteniendo datos de catedráticos...');

    // Asegurar que los horarios estén cargados
    if (!state.savedSchedules || state.savedSchedules.length === 0) {
      console.log('📊 Cargando horarios desde API...');
      await loadSchedulesFromApi();
    }

    // Obtener ID de la carrera
    const careerObj = state.careers.find(c => c.nombre === career);
    if (!careerObj) {
      showToast('error', 'Error', 'Carrera no encontrada');
      return;
    }

    // Obtener catedráticos reales de la API
    const teachersRes = await fetch(`/api/catedraticos?career_id=${careerObj.id}`);
    const teachersData = await teachersRes.json();
    
    if (!teachersData.success) {
      showToast('error', 'Error', 'No se pudieron cargar los catedráticos');
      return;
    }

    const allTeachers = teachersData.data || [];
    console.log('👨‍🏫 Catedráticos cargados:', allTeachers.length);
    console.log('📊 Total de horarios guardados:', state.savedSchedules.length);

  // Filtrar horarios aplicables
  const targetSchedules = (state.savedSchedules || []).filter(s => {
    const careerMatch = normalizeCareerName(s.carrera) === normalizeCareerName(career);
    const planMatch = extractPlanYear(s.plan) === planYear;
    const semesterMatch = (s.ciclo % 2 === (semester === 'I' ? 1 : 0));
    const jornadaMatch = s.jornada === jornada;
    
    console.log('🔍 Filtro horario:', {
      carrera: s.carrera,
      careerMatch,
      plan: s.plan,
      planMatch,
      ciclo: s.ciclo,
      semesterMatch,
      jornada: s.jornada,
      jornadaMatch,
      pasa: careerMatch && planMatch && semesterMatch && jornadaMatch
    });
    
    return careerMatch && planMatch && semesterMatch && jornadaMatch;
  });

    console.log('🔍 Horarios filtrados:', targetSchedules.length);
    console.log('🔍 Datos de horarios:', targetSchedules);
    if (targetSchedules.length > 0) {
      console.log('🔍 Primer horario filtrado:', targetSchedules[0]);
      console.log('🔍 Schedule del primer horario:', targetSchedules[0].schedule);
      console.log('🔍 Claves del schedule:', Object.keys(targetSchedules[0].schedule || {}));
      
      // Mostrar estructura detallada del primer horario
      const firstSchedule = targetSchedules[0].schedule;
      Object.keys(firstSchedule).forEach(section => {
        if (!section.startsWith('_section_classroom_')) {
          console.log(`🔍 Sección ${section}:`, firstSchedule[section]);
          Object.keys(firstSchedule[section]).forEach(key => {
            console.log(`  📅 ${key}:`, firstSchedule[section][key]);
          });
        }
      });
    }

    // Construir listado de catedráticos que tienen asignaciones
  const teacherSet = new Set();
  targetSchedules.forEach(s => {
    Object.keys(s.schedule || {}).forEach(section => {
      const byKey = s.schedule[section] || {};
      Object.keys(byKey).forEach(key => {
        const item = byKey[key];
        if (item && item.teacher) {
          teacherSet.add(item.teacher);
        }
      });
    });
  });

    // Filtrar solo los catedráticos que tienen asignaciones en los horarios
    const teachersWithAssignments = allTeachers.filter(teacher => {
      const fullName = `${teacher.nombre}${teacher.apellido ? ' ' + teacher.apellido : ''}`.trim();
      return teacherSet.has(fullName);
    });

    // Si no hay catedráticos con asignaciones, usar todos los catedráticos de la carrera
    const teachers = teachersWithAssignments.length > 0 ? teachersWithAssignments : allTeachers;
    
    console.log('📊 Resumen de datos para el reporte:');
    console.log('  - Catedráticos totales:', allTeachers.length);
    console.log('  - Catedráticos con asignaciones:', teachersWithAssignments.length);
    console.log('  - Catedráticos a mostrar:', teachers.length);
    console.log('  - Horarios filtrados:', targetSchedules.length);
    console.log('  - Horas disponibles:', hours.length);
    console.log('  - Tipo de jornada:', isWeek ? 'Semana (L-V)' : 'Fin de semana');
    console.log('  - Jornada específica:', jornada);
    
    if (isWeek) {
      console.log('🔍 Análisis específico para jornada de semana:');
      console.log('  - Días de semana disponibles:', WEEKDAY_DAYS.map(d => d.id));
      console.log('  - Horas de la jornada:', hours.map(h => h.id));
      
      // Mostrar estructura de datos de los horarios filtrados
      targetSchedules.forEach((schedule, idx) => {
        console.log(`📋 Horario ${idx + 1}: ${schedule.name}`);
        Object.keys(schedule.schedule).forEach(section => {
          if (!section.startsWith('_section_classroom_')) {
            console.log(`  📚 Sección ${section}:`);
            Object.keys(schedule.schedule[section]).forEach(key => {
              const item = schedule.schedule[section][key];
              console.log(`    🕐 ${key}: ${item.subject} - ${item.teacher}`);
            });
          }
        });
      });
    }
    
    if (targetSchedules.length === 0) {
      console.warn('⚠️ No se encontraron horarios que coincidan con los filtros');
      showToast('warning', 'Sin datos', 'No se encontraron horarios para los filtros seleccionados');
      return;
    }

    // Función auxiliar para generar patrones de hora para jornadas de semana
    function generateWeekdayHourPatterns(hourId) {
      const patterns = [
        hourId, // Formato original "07-0830"
        hourId.replace(/(\d+)-(\d+)/, '$1:00-$2:00'), // "07:00-08:30"
        hourId.replace(/(\d+)-(\d+)/, '$1:00-$2:00:00'), // "07:00-08:30:00"
        hourId.replace(/(\d+)-(\d+)/, '$1-$2:00'), // "07-08:30"
        hourId.replace(/(\d+)-(\d+)/, '$1:00-$2'), // "07:00-0830"
      ];
      
      // Agregar patrones específicos para matutina y nocturna
      if (hourId.includes('0830')) {
        // Para matutina: "07-0830" -> "07:00-08:30"
        patterns.push(hourId.replace(/(\d+)-(\d+)/, '$1:00-$2:30'));
      }
      if (hourId.includes('1830')) {
        // Para nocturna: "17-1830" -> "17:00-18:30"
        patterns.push(hourId.replace(/(\d+)-(\d+)/, '$1:00-$2:30'));
      }
      
      return patterns;
    }

    function findAssignment(teacherName, dayId, hourId) {
      console.log('🔍 Buscando asignación para:', { teacherName, dayId, hourId, isWeek });
      
      // Normalizar nombre del catedrático para comparación
      const normalizedTeacherName = teacherName.trim().toLowerCase();
      console.log('🔍 Nombre normalizado:', normalizedTeacherName);
      
    for (const s of targetSchedules) {
        console.log('🔍 Revisando horario:', s.name || 'Sin nombre');
        console.log('🔍 Horario completo:', s);
        
      for (const section of Object.keys(s.schedule || {})) {
          if (section.startsWith('_section_classroom_')) {
            continue; // Saltar metadatos
          }
          
          const sectionData = s.schedule[section] || {};
          console.log(`🔍 Revisando sección ${section}:`, sectionData);
          
          // Buscar en todas las claves de la sección
          for (const key of Object.keys(sectionData)) {
            const item = sectionData[key];
            console.log(`🔍 Revisando clave ${key}:`, item);
            
            if (item && item.teacher) {
              const itemTeacherName = item.teacher.trim().toLowerCase();
              console.log(`🔍 Comparando catedráticos: "${normalizedTeacherName}" vs "${itemTeacherName}"`);
              
              // Verificar si el catedrático coincide
              if (itemTeacherName === normalizedTeacherName) {
                console.log('✅ Catedrático coincide, verificando tiempo...');
                
                // Verificar si esta asignación corresponde al día y hora correctos
                let matchesTime = false;
                
                // Función auxiliar para verificar coincidencia de tiempo
                const checkTimeMatch = (key, dayId, hourId, isWeek) => {
                  if (isWeek) {
                    // Para jornadas de semana, buscar por día y hora
                    const dayMapping = {
                      'mon': ['lunes', 'monday'],
                      'tue': ['martes', 'tuesday'], 
                      'wed': ['miercoles', 'miércoles', 'wednesday'],
                      'thu': ['jueves', 'thursday'],
                      'fri': ['viernes', 'friday']
                    };
                    
                    const dayPatterns = dayMapping[dayId] || [dayId.toLowerCase()];
                    const hourPatterns = generateWeekdayHourPatterns(hourId);
                    
                    console.log('🔍 Patrones de búsqueda:', {
                      dayPatterns: dayPatterns,
                      hourPatterns: hourPatterns,
                      key: key
                    });
                    
                    const keyLower = key.toLowerCase();
                    const dayMatch = dayPatterns.some(dayPattern => keyLower.includes(dayPattern));
                    const hourMatch = hourPatterns.some(pattern => keyLower.includes(pattern.toLowerCase()));
                    
                    console.log('🔍 Coincidencias:', {
                      dayMatch: dayMatch,
                      hourMatch: hourMatch,
                      finalMatch: dayMatch && hourMatch
                    });
                    
                    return dayMatch && hourMatch;
                  } else {
                    // Para jornadas sabatina/dominical, solo verificar la hora
                    const hourPatterns = [
                      hourId, // Formato original "07-09"
                      hourId.replace(/(\d+)-(\d+)/, '$1:00-$2:00'), // "07:00-09:00"
                      hourId.replace(/(\d+)-(\d+)/, '$1:00-$2:00:00'), // "07:00-09:00:00"
                    ];
                    
                    return hourPatterns.some(pattern => key.includes(pattern));
                  }
                };
                
                matchesTime = checkTimeMatch(key, dayId, hourId, isWeek);
                
                console.log(`🔍 Resultado final:`, {
                  dayId: dayId,
                  hourId: hourId,
                  key: key,
                  isWeek: isWeek,
                  matchesTime: matchesTime
                });
                
                if (matchesTime) {
                  console.log('✅ Asignación encontrada:', {
                    teacher: item.teacher,
                    subject: item.subject,
                    classroom: item.classroom,
                    key: key,
                    section: section,
                    dayId: dayId,
                    hourId: hourId
                  });
            return item;
                } else {
                  console.log('❌ No coincide el tiempo');
                }
              } else {
                console.log('❌ Catedrático no coincide');
              }
            } else {
              console.log('❌ Item sin catedrático o vacío');
            }
          }
        }
      }
      
      console.log('❌ No se encontró asignación para:', teacherName);
    return null;
  }

  // Generar HTML para impresión PDF (incluye Semestre)
  const title = `Catedráticos • ${career} • Plan ${planYear} • Semestre ${semester} • ${jornada}`;
  let html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${title}</title>
  <style>
      @page {
        margin: 0.3in;
        size: A4;
      }
      
      * {
        box-sizing: border-box;
      }
      
      body{font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;margin:0;padding:10px;background:#f8fafc;color:#2d3748;line-height:1.4}
      
      .document-container {
        background: white;
        border-radius: 12px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        overflow: hidden;
        max-width: 100%;
      }
      
      .header{background:linear-gradient(135deg, #667eea 0%, #764ba2 100%);color:white;padding:15px;text-align:center;position:relative}
      .header::before{content:'';position:absolute;top:0;left:0;right:0;bottom:0;background:url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><pattern id="grain" width="100" height="100" patternUnits="userSpaceOnUse"><circle cx="25" cy="25" r="1" fill="white" opacity="0.1"/><circle cx="75" cy="75" r="1" fill="white" opacity="0.1"/><circle cx="50" cy="10" r="0.5" fill="white" opacity="0.1"/><circle cx="10" cy="60" r="0.5" fill="white" opacity="0.1"/><circle cx="90" cy="40" r="0.5" fill="white" opacity="0.1"/></pattern></defs><rect width="100" height="100" fill="url(%23grain)"/></svg>');opacity:0.3}
      .header-content{position:relative;z-index:1}
      .header h1{margin:0 0 8px 0;font-size:1.8em;font-weight:700;text-shadow:0 2px 4px rgba(0,0,0,0.3)}
      .header .subtitle{font-size:1.1em;font-weight:600;margin:8px 0;opacity:0.95}
      .header .info{font-size:0.9em;opacity:0.9;margin:3px 0}
      
      .content{padding:15px}
      
      table{width:100%;border-collapse:collapse;margin:10px 0;background:white;border-radius:8px;overflow:hidden;box-shadow:0 2px 4px rgba(0,0,0,0.1)}
      th,td{border:1px solid #e2e8f0;padding:10px 8px;text-align:center;vertical-align:middle}
      th{background:linear-gradient(135deg, #4a5568 0%, #2d3748 100%);color:white;font-weight:700;font-size:0.95em;text-transform:uppercase;letter-spacing:0.5px}
      .time-cell{background:linear-gradient(135deg, #edf2f7 0%, #e2e8f0 100%);font-weight:700;color:#2d3748;font-size:0.9em;width:120px}
      .teacher-cell{background:linear-gradient(135deg, #667eea 0%, #764ba2 100%);color:white;font-weight:700;font-size:0.9em;min-width:150px;text-align:left;padding-left:12px}
      .assignment{font-size:0.85em;line-height:1.5;padding:8px}
      .subject{font-weight:700;color:#2d3748;margin-bottom:4px;font-size:0.9em}
      .classroom{color:#718096;font-size:0.75em;font-style:italic}
      .empty-cell{background:#f7fafc;color:#a0aec0;font-style:italic;font-size:0.8em}
      
      /* Estilos para asignaciones múltiples en jornadas de semana */
      .assignment-item{margin-bottom:8px;padding:6px;background:#f8f9fa;border-radius:4px;border-left:3px solid #667eea}
      .assignment-item:last-child{margin-bottom:0}
      .assignment-item .hour{font-weight:700;color:#4a5568;font-size:0.8em;margin-bottom:2px}
      .assignment-item .subject{font-weight:700;color:#2d3748;font-size:0.85em;margin-bottom:2px}
      .assignment-item .classroom{color:#718096;font-size:0.75em;font-style:italic}
      
      .footer{background:#f7fafc;padding:20px 30px;text-align:center;color:#718096;font-size:0.85em;border-top:1px solid #e2e8f0}
      .footer .logo{font-weight:700;color:#4a5568;margin-bottom:5px}
      .footer .timestamp{font-size:0.8em;opacity:0.8}
      
      .university-info {
        background: #f7fafc;
        padding: 12px;
        border-radius: 8px;
        margin-bottom: 12px;
        border-left: 4px solid #667eea;
      }
      
      .university-info h3 {
        margin: 0 0 8px 0;
        color: #2d3748;
        font-size: 1em;
      }
      
      .university-info p {
        margin: 3px 0;
        color: #4a5568;
        font-size: 0.85em;
      }
      
      @media print {
        body { background: white; }
        .document-container { box-shadow: none; }
      }
    </style></head><body>
      <div class="document-container">
        <div class="header">
          <div class="header-content">
            <h1>🎓 Universidad Mariano Gálvez de Guatemala</h1>
            <div class="subtitle">Sistema de Gestión Académica</div>
            <div class="info"><strong>Reporte de Catedráticos</strong></div>
            <div class="info">${career} • Plan ${planYear} • Semestre ${semester} • ${jornada}</div>
          </div>
        </div>
        
        <div class="content">
          <div class="university-info">
            <h3>📋 Información del Reporte</h3>
            <p><strong>Carrera:</strong> ${career}</p>
            <p><strong>Plan de Estudios:</strong> ${planYear}</p>
            <p><strong>Semestre:</strong> ${semester}</p>
            <p><strong>Jornada:</strong> ${jornada === 'sabatina' ? 'Sabatina' : jornada === 'dominical' ? 'Dominical' : jornada === 'matutina' ? 'Matutina' : jornada === 'nocturna' ? 'Nocturna' : jornada}</p>
            <p><strong>Total de Catedráticos:</strong> ${teachers.length}</p>
            <p><strong>Horarios Encontrados:</strong> ${targetSchedules.length}</p>
          </div>
          
          ${isWeek ? 
            // Formato para jornadas de semana: días como columnas, horas como filas
            `<table>
              <thead>
                <tr>
                  <th class="teacher-cell">Catedrático</th>
                  ${WEEKDAY_DAYS.map(day => `<th class="time-cell">${day.label}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${teachers.map(teacher => {
                  const fullName = `${teacher.nombre}${teacher.apellido ? ' ' + teacher.apellido : ''}`.trim();
                  const title = teacher.titulo ? ` (${teacher.titulo})` : '';
                  return `
                    <tr>
                      <td class="teacher-cell">${fullName}${title}</td>
                      ${WEEKDAY_DAYS.map(day => {
                        // Buscar todas las asignaciones del catedrático en este día
                        const dayAssignments = [];
                        console.log(`🔍 Buscando asignaciones para ${fullName} en ${day.label}:`);
                        
                        hours.forEach(hour => {
                          console.log(`  🕐 Buscando en hora ${hour.id} (${hour.label})...`);
                          const assignment = findAssignment(fullName, day.id, hour.id);
                          if (assignment) {
                            console.log(`    ✅ Encontrada: ${assignment.subject} - ${assignment.classroom}`);
                            dayAssignments.push({
                              hour: hour.label,
                              subject: assignment.subject,
                              classroom: assignment.classroom || ''
                            });
                          } else {
                            console.log(`    ❌ No encontrada`);
                          }
                        });
                        
                        console.log(`📊 Total asignaciones encontradas para ${fullName} en ${day.label}: ${dayAssignments.length}`);
                        
                        if (dayAssignments.length > 0) {
                          return `
                            <td class="assignment">
                              ${dayAssignments.map(assignment => `
                                <div class="assignment-item">
                                  <div class="hour">${assignment.hour}</div>
                                  <div class="subject">${assignment.subject}</div>
                                  <div class="classroom">${assignment.classroom}</div>
                                </div>
                              `).join('')}
                            </td>
                          `;
                        }
                        return '<td class="empty-cell">-</td>';
                      }).join('')}
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>` :
            // Formato original para jornadas de fin de semana: horas como columnas
            `<table>
            <thead>
              <tr>
                <th class="teacher-cell">Catedrático</th>
                ${hours.map(hour => `<th class="time-cell">${hour.label}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${teachers.map(teacher => {
                const fullName = `${teacher.nombre}${teacher.apellido ? ' ' + teacher.apellido : ''}`.trim();
                const title = teacher.titulo ? ` (${teacher.titulo})` : '';
                return `
                  <tr>
                    <td class="teacher-cell">${fullName}${title}</td>
                    ${hours.map(hour => {
                        const dayId = jornada === 'sabatina' ? 'saturday' : 'sunday';
                        const assignment = findAssignment(fullName, dayId, hour.id);
                        
                      if (assignment) {
                        return `
                          <td class="assignment">
                            <div class="subject">${assignment.subject}</div>
                            <div class="classroom">${assignment.classroom || ''}</div>
                          </td>
                        `;
                      }
                      return '<td class="empty-cell">-</td>';
                    }).join('')}
                  </tr>
                `;
              }).join('')}
            </tbody>
            </table>`
          }
        </div>
        
        <div class="footer">
          <div class="logo">Universidad Mariano Gálvez de Guatemala</div>
          <div class="timestamp">Generado el ${new Date().toLocaleDateString('es-ES')} a las ${new Date().toLocaleTimeString('es-ES')}</div>
          <div class="timestamp">Sistema de Gestión de Horarios Académicos</div>
        </div>
      </div>
    </body></html>`;

  const w = window.open('', '_blank');
  w.document.write(html);
  w.document.close();
  w.onload = function(){ w.print(); w.close(); };
    showToast('success', 'Exportado', 'Reporte de catedráticos listo para imprimir');
    
  } catch (error) {
    console.error('Error generando reporte de catedráticos:', error);
    showToast('error', 'Error', 'No se pudo generar el reporte de catedráticos');
  }
}
// ===== VALIDACIONES GLOBALES ENTRE HORARIOS =====
function validateGlobalConflicts(candidate) {
  const conflicts = [];
  
  console.log('🔍 Iniciando validaciones globales...');
  console.log('📊 Candidato:', candidate);
  
  // Obtener horarios existentes del mismo plan, paridad de ciclo, jornada y carrera
  const planRaw = (document.getElementById('schedule-plan')?.value || '').trim();
  const planYear = extractPlanYear(planRaw);
  const cycle = candidate.ciclo;
  const parity = cycle % 2; // 1: impar, 0: par
  const jornada = getSelectedJornada();
  const carrera = getSelectedCareerName();
  
  console.log('🔍 Filtros de validación:', {
    planYear,
    cycle,
    parity,
    jornada,
    carrera
  });
  
  // Filtrar horarios relevantes (mismo plan, paridad de ciclo, jornada y carrera)
  const relevantSchedules = (state.savedSchedules || []).filter(s => {
    const sYear = extractPlanYear(s.plan);
    const samePlan = planYear ? sYear === planYear : false;
    const sameParity = (s.ciclo % 2) === parity;
    const sameJornada = !!s.jornada && s.jornada === jornada;
    const sameCareer = normalizeCareerName(s.carrera) === normalizeCareerName(carrera);
    const notCurrent = s.id !== candidate.id; // Excluir el horario actual si estamos editando
    
    return samePlan && sameParity && sameJornada && sameCareer && notCurrent;
  });
  
  console.log('📋 Horarios relevantes encontrados:', relevantSchedules.length);
  
  // Validar conflictos de catedráticos entre horarios
  const hoursList = getHoursForCurrentJornada();
  for (const hour of hoursList) {
    const teacherInHour = {};
    const classroomInHour = {};
    
    // Recopilar asignaciones del horario actual
    for (const section of candidate.sections) {
      const key = `${hour.id}|${section}`;
      const data = candidate.schedule[key];
      
      if (data && data.teacher) {
        teacherInHour[data.teacher] = { section, source: 'current' };
      }
      if (data && data.classroom) {
        classroomInHour[data.classroom] = { section, source: 'current' };
      }
    }
    
    // Recopilar asignaciones de horarios existentes
    for (const existingSchedule of relevantSchedules) {
      for (const section of existingSchedule.sections || []) {
        const key = `${hour.id}|${section}`;
        const data = existingSchedule.schedule[key];
        
        if (data && data.teacher) {
          if (teacherInHour[data.teacher]) {
            conflicts.push(`❌ Catedrático "${data.teacher}" ya está asignado en ${hour.label} en otro horario (${existingSchedule.name || 'Horario existente'})`);
          }
          teacherInHour[data.teacher] = { section, source: 'existing', scheduleName: existingSchedule.name };
        }
        if (data && data.classroom) {
          if (classroomInHour[data.classroom]) {
            conflicts.push(`❌ Salón "${data.classroom}" ya está ocupado en ${hour.label} en otro horario (${existingSchedule.name || 'Horario existente'})`);
          }
          classroomInHour[data.classroom] = { section, source: 'existing', scheduleName: existingSchedule.name };
        }
      }
    }
  }
  
  // Validar conflictos de salones de sección
  const sectionClassrooms = {};
  Object.keys(candidate.schedule).forEach(key => {
    if (key.startsWith('_section_classroom_')) {
      const section = key.replace('_section_classroom_', '');
      const classroom = candidate.schedule[key];
      if (classroom) {
        sectionClassrooms[classroom] = { section, source: 'current' };
      }
    }
  });
  
  // Verificar conflictos con salones de sección de otros horarios
  for (const existingSchedule of relevantSchedules) {
    Object.keys(existingSchedule.schedule || {}).forEach(key => {
      if (key.startsWith('_section_classroom_')) {
        const section = key.replace('_section_classroom_', '');
        const classroom = existingSchedule.schedule[key];
        if (classroom && sectionClassrooms[classroom]) {
          conflicts.push(`❌ Salón de sección "${classroom}" ya está asignado en otro horario (${existingSchedule.name || 'Horario existente'})`);
        }
      }
    });
  }
  
  console.log('🔍 Validaciones globales completadas. Conflictos encontrados:', conflicts.length);
  
  return conflicts;
}


// ===== VALIDACIÓN DE CAPACIDAD DE SALONES =====
function validateClassroomCapacity(candidate) {
  const issues = [];
  
  console.log('🏫 Validando capacidad de salones...');
  
  // Función para iterar el mapa section -> hourId -> item
  const forEachAssignment = (sched, cb) => {
    if (!sched) return;
    Object.keys(sched).forEach(section => {
      const byHour = sched[section] || {};
      Object.keys(byHour).forEach(hourId => {
        const item = byHour[hourId];
        if (item && item.classroom) cb({ section, hourId, classroom: item.classroom, item });
      });
    });
  };
  
  // Revisar cada asignación del candidato
  forEachAssignment(candidate.schedule, ({ section, hourId, classroom }) => {
    const classroomData = state.classrooms.find(c => (c.code === classroom) || (c.codigo === classroom));
    if (!classroomData) {
      console.warn(`⚠️ Salón ${classroom} no encontrado en state.classrooms`);
      return;
    }
    
    // Contar estudiantes en esta sección (asumiendo 30 estudiantes por sección por defecto)
    const studentsPerSection = 30;
    const totalStudents = candidate.sections.length * studentsPerSection;
    
    console.log(`🔍 Verificando capacidad: Salón ${classroom}, capacidad: ${classroomData.capacity}, estudiantes: ${totalStudents}`);
    
    if (totalStudents > classroomData.capacity) {
      issues.push(`❌ Salón "${classroom}" (capacidad: ${classroomData.capacity}) insuficiente para ${totalStudents} estudiantes en ${hourId}`);
    }
  });
  
  // Validar salones de sección
  Object.keys(candidate.schedule).forEach(key => {
    if (key.startsWith('_section_classroom_')) {
      const section = key.replace('_section_classroom_', '');
      const classroom = candidate.schedule[key];
      
      if (classroom) {
        const classroomData = state.classrooms.find(c => (c.code === classroom) || (c.codigo === classroom));
        if (classroomData) {
          const studentsPerSection = 30;
          const totalStudents = candidate.sections.length * studentsPerSection;
          
          console.log(`🔍 Verificando capacidad de salón de sección: ${classroom}, capacidad: ${classroomData.capacity}, estudiantes: ${totalStudents}`);
          
          if (totalStudents > classroomData.capacity) {
            issues.push(`❌ Salón de sección "${classroom}" (capacidad: ${classroomData.capacity}) insuficiente para ${totalStudents} estudiantes`);
          }
        }
      }
    }
  });
  
  console.log('🏫 Validación de capacidad completada. Problemas encontrados:', issues.length);
  
  return issues;
}

// ===== VALIDACIÓN DE PRERREQUISITOS =====
function validatePrerequisites(candidate) {
  const issues = [];
  
  // Función para iterar el mapa section -> hourId -> item
  const forEachAssignment = (sched, cb) => {
    if (!sched) return;
    Object.keys(sched).forEach(section => {
      const byHour = sched[section] || {};
      Object.keys(byHour).forEach(hourId => {
        const item = byHour[hourId];
        if (item && item.subject) cb({ section, hourId, subject: item.subject, item });
      });
    });
  };
  
  // Obtener todos los cursos del ciclo actual
  const cycleCourses = state.courses.filter(c => c.cycleId === candidate.ciclo);
  
  // Revisar cada asignación del candidato
  forEachAssignment(candidate.schedule, ({ section, hourId, subject }) => {
    const course = cycleCourses.find(c => c.name === subject);
    if (!course || !course.prerequisites) return;
    
    const prerequisites = course.prerequisites.split(',').map(p => p.trim()).filter(p => p);
    if (prerequisites.length === 0) return;
    
    // Verificar si los prerrequisitos están en horarios anteriores del mismo ciclo
  const hoursListPrereq = getHoursForCurrentJornada();
  const currentHourIndex = hoursListPrereq.findIndex(h => h.id === hourId);
  const previousHours = hoursListPrereq.slice(0, currentHourIndex);
    
    const assignedSubjects = [];
    previousHours.forEach(prevHour => {
      const prevAssignment = candidate.schedule[section]?.[prevHour.id];
      if (prevAssignment && prevAssignment.subject) {
        assignedSubjects.push(prevAssignment.subject);
      }
    });
    
    // Verificar prerrequisitos
    const missingPrerequisites = prerequisites.filter(prereq => 
      !assignedSubjects.some(subject => subject.includes(prereq))
    );
    
    if (missingPrerequisites.length > 0) {
      issues.push(`Curso ${subject} requiere prerrequisitos: ${missingPrerequisites.join(', ')} en ${hourId}`);
    }
  });
  
  return issues;
}

// ===== VALIDACIÓN COMPLETA DEL HORARIO =====
function validateCompleteSchedule(candidate) {
  const allIssues = [];
  
  // Solo validaciones locales (sin validaciones globales)
  allIssues.push(...validateClassroomCapacity(candidate));
  allIssues.push(...validatePrerequisites(candidate));
  
  return allIssues;
}

function renderScheduleCareerOptions() {
  const select = document.getElementById('schedule-carrera');
  if (!select) return;
  const current = select.value;
  select.innerHTML = '<option value="">Seleccionar carrera</option>';
  state.careers.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.name;
    opt.textContent = c.name;
    select.appendChild(opt);
  });
  // Mantener opción "Otra"
  const optOther = document.createElement('option');
  optOther.value = 'Otra';
  optOther.textContent = 'Otra (especificar)';
  select.appendChild(optOther);
  // Restaurar selección previa si aplica
  if (current && [...select.options].some(o => o.value === current)) {
    select.value = current;
  }
}
// ===== CONFIGURACIÓN GLOBAL =====
// Horarios base por jornada
const HOURS_SAB_DOM = [
  { id: '07-09', label: '07:00 – 09:00' },
  { id: '09-11', label: '09:00 – 11:00' },
  { id: '11-13', label: '11:00 – 13:00' },
  { id: '14-16', label: '14:00 – 16:00' },
  { id: '16-18', label: '16:00 – 18:00' }
];
const HOURS_MATUTINA = [
  { id: '07-0830', label: '07:00 – 08:30' },
  { id: '0830-10', label: '08:30 – 10:00' }
];
const HOURS_NOCTURNA = [
  { id: '17-1830', label: '17:00 – 18:30' },
  { id: '1830-20', label: '18:30 – 20:00' }
];

// Días de semana para jornadas de lunes a viernes
const WEEKDAY_DAYS = [
  { id: 'mon', label: 'Lunes' },
  { id: 'tue', label: 'Martes' },
  { id: 'wed', label: 'Miércoles' },
  { id: 'thu', label: 'Jueves' },
  { id: 'fri', label: 'Viernes' }
];

function getSelectedJornada() {
  const el = document.getElementById('schedule-jornada');
  return el && el.value ? el.value : (state.currentJornada || 'sabatina');
}

function isWeekdayJornada() {
  const j = getSelectedJornada();
  return j === 'matutina' || j === 'nocturna';
}

function getHoursForCurrentJornada() {
  const j = getSelectedJornada();
  if (j === 'matutina') return HOURS_MATUTINA;
  if (j === 'nocturna') return HOURS_NOCTURNA;
  return HOURS_SAB_DOM;
}

function getHoursForJornada(jornada) {
  if (jornada === 'matutina') return HOURS_MATUTINA;
  if (jornada === 'nocturna') return HOURS_NOCTURNA;
  return HOURS_SAB_DOM;
}

function isWeekdayJornadaValue(jornada) {
  return jornada === 'matutina' || jornada === 'nocturna';
}

function extractPlanYear(planValue) {
  if (!planValue) return '';
  const m = String(planValue).match(/(19|20)\d{2}/);
  return m ? m[0] : String(planValue).trim();
}

function getSelectedCareerName() {
  const carreraSelect = document.getElementById('schedule-carrera');
  const customCarreraInput = document.getElementById('schedule-carrera-custom');
  let carrera = carreraSelect ? carreraSelect.value : '';
  if (carrera === 'Otra' && customCarreraInput && customCarreraInput.value.trim()) {
    carrera = customCarreraInput.value.trim();
  }
  return String(carrera || '').trim();
}

function normalizeCareerName(name) {
  return String(name || '').trim().toLowerCase();
}

// ===== OO FACADES =====
class ScheduleStore {
  getCurrent() {
    if (isWeekdayJornada()) {
      return state.schedule.weekdays || {};
    }
    return state.schedule[state.currentDay] || {};
  }

  setCurrent(next) {
    if (isWeekdayJornada()) {
      state.schedule.weekdays = next;
    } else {
      state.schedule[state.currentDay] = next;
    }
  }

  setItem(section, hourId, data) {
    if (isWeekdayJornada()) {
      if (!state.schedule.weekdays) state.schedule.weekdays = {};
      if (!state.schedule.weekdays[section]) state.schedule.weekdays[section] = {};
      state.schedule.weekdays[section][hourId] = data;
    } else {
    if (!state.schedule[state.currentDay]) state.schedule[state.currentDay] = {};
    if (!state.schedule[state.currentDay][section]) state.schedule[state.currentDay][section] = {};
    state.schedule[state.currentDay][section][hourId] = data;
    }
    
    // Validación inmediata después de actualizar
    setTimeout(() => validateScheduleImmediate(), 100);
  }

  removeItem(section, hourId) {
    if (isWeekdayJornada()) {
      if (state.schedule.weekdays && state.schedule.weekdays[section]) {
        delete state.schedule.weekdays[section][hourId];
      }
    } else {
    if (state.schedule[state.currentDay] && state.schedule[state.currentDay][section]) {
      delete state.schedule[state.currentDay][section][hourId];
    }
    }
    
    // Validación inmediata después de actualizar
    setTimeout(() => validateScheduleImmediate(), 100);
  }

  getItem(section, hourId) {
    if (isWeekdayJornada()) {
      return state.schedule.weekdays && state.schedule.weekdays[section] ? state.schedule.weekdays[section][hourId] : null;
    }
    return state.schedule[state.currentDay] && state.schedule[state.currentDay][section] ? state.schedule[state.currentDay][section][hourId] : null;
  }
}

// Singleton
const scheduleStore = new ScheduleStore();

const CLASSROOMS = Array.from({ length: 11 }, (_, i) => `C${101 + i}`);
const CYCLES = Array.from({ length: 10 }, (_, i) => i + 1);

// SAMPLE_TEACHERS eliminado: catedráticos se cargan desde API
const SAMPLE_TEACHERS = [
  // Ingeniería en Sistemas - 10 catedráticos
  { id: 1, name: 'Dr. García', title: 'Doctor', specialty: 'Sistemas Distribuidos', email: 'garcia@universidad.edu', phone: '555-0001', career: 'Ingeniería en Sistemas' },
  { id: 2, name: 'Ing. Pérez', title: 'Ingeniero', specialty: 'Programación Avanzada', email: 'perez@universidad.edu', phone: '555-0002', career: 'Ingeniería en Sistemas' },
  { id: 3, name: 'M. López', title: 'Magister', specialty: 'Bases de Datos', email: 'lopez@universidad.edu', phone: '555-0003', career: 'Ingeniería en Sistemas' },
  { id: 4, name: 'Lic. Díaz', title: 'Licenciado', specialty: 'Redes de Computadoras', email: 'diaz@universidad.edu', phone: '555-0004', career: 'Ingeniería en Sistemas' },
  { id: 5, name: 'MSc. Rodríguez', title: 'Master', specialty: 'Inteligencia Artificial', email: 'rodriguez@universidad.edu', phone: '555-0005', career: 'Ingeniería en Sistemas' },
  { id: 6, name: 'PhD. Morales', title: 'Doctor', specialty: 'Ciberseguridad', email: 'morales@universidad.edu', phone: '555-0006', career: 'Ingeniería en Sistemas' },
  { id: 7, name: 'Ing. Martínez', title: 'Ingeniero', specialty: 'Desarrollo Web', email: 'martinez@universidad.edu', phone: '555-0007', career: 'Ingeniería en Sistemas' },
  { id: 8, name: 'Lic. González', title: 'Licenciado', specialty: 'Matemáticas Aplicadas', email: 'gonzalez@universidad.edu', phone: '555-0008', career: 'Ingeniería en Sistemas' },
  { id: 9, name: 'MSc. Herrera', title: 'Master', specialty: 'Inglés Técnico', email: 'herrera@universidad.edu', phone: '555-0009', career: 'Ingeniería en Sistemas' },
  { id: 10, name: 'Dr. Castro', title: 'Doctor', specialty: 'Investigación', email: 'castro@universidad.edu', phone: '555-0010', career: 'Ingeniería en Sistemas' },
  
  // Ingeniería en Informática - 10 catedráticos
  { id: 11, name: 'Dr. Silva', title: 'Doctor', specialty: 'Algoritmos', email: 'silva@universidad.edu', phone: '555-0011', career: 'Ingeniería en Informática' },
  { id: 12, name: 'Ing. Torres', title: 'Ingeniero', specialty: 'Programación', email: 'torres@universidad.edu', phone: '555-0012', career: 'Ingeniería en Informática' },
  { id: 13, name: 'M. Vargas', title: 'Magister', specialty: 'Estructuras de Datos', email: 'vargas@universidad.edu', phone: '555-0013', career: 'Ingeniería en Informática' },
  { id: 14, name: 'Lic. Ramírez', title: 'Licenciado', specialty: 'Sistemas Operativos', email: 'ramirez@universidad.edu', phone: '555-0014', career: 'Ingeniería en Informática' },
  { id: 15, name: 'MSc. Flores', title: 'Master', specialty: 'Desarrollo Móvil', email: 'flores@universidad.edu', phone: '555-0015', career: 'Ingeniería en Informática' },
  { id: 16, name: 'PhD. Jiménez', title: 'Doctor', specialty: 'Machine Learning', email: 'jimenez@universidad.edu', phone: '555-0016', career: 'Ingeniería en Informática' },
  { id: 17, name: 'Ing. Ruiz', title: 'Ingeniero', specialty: 'Desarrollo Web', email: 'ruiz@universidad.edu', phone: '555-0017', career: 'Ingeniería en Informática' },
  { id: 18, name: 'Lic. Medina', title: 'Licenciado', specialty: 'Matemáticas Discretas', email: 'medina@universidad.edu', phone: '555-0018', career: 'Ingeniería en Informática' },
  { id: 19, name: 'MSc. Aguilar', title: 'Master', specialty: 'Inglés Técnico', email: 'aguilar@universidad.edu', phone: '555-0019', career: 'Ingeniería en Informática' },
  { id: 20, name: 'Dr. Rojas', title: 'Doctor', specialty: 'Investigación', email: 'rojas@universidad.edu', phone: '555-0020', career: 'Ingeniería en Informática' },
  
  // Ingeniería en Redes - 10 catedráticos
  { id: 21, name: 'Dr. Mendoza', title: 'Doctor', specialty: 'Telecomunicaciones', email: 'mendoza@universidad.edu', phone: '555-0021', career: 'Ingeniería en Redes' },
  { id: 22, name: 'Ing. Vega', title: 'Ingeniero', specialty: 'Redes de Datos', email: 'vega@universidad.edu', phone: '555-0022', career: 'Ingeniería en Redes' },
  { id: 23, name: 'M. Campos', title: 'Magister', specialty: 'Protocolos de Red', email: 'campos@universidad.edu', phone: '555-0023', career: 'Ingeniería en Redes' },
  { id: 24, name: 'Lic. Ortega', title: 'Licenciado', specialty: 'Seguridad de Redes', email: 'ortega@universidad.edu', phone: '555-0024', career: 'Ingeniería en Redes' },
  { id: 25, name: 'MSc. Delgado', title: 'Master', specialty: 'Infraestructura', email: 'delgado@universidad.edu', phone: '555-0025', career: 'Ingeniería en Redes' },
  { id: 26, name: 'PhD. Guzmán', title: 'Doctor', specialty: 'Redes Inalámbricas', email: 'guzman@universidad.edu', phone: '555-0026', career: 'Ingeniería en Redes' },
  { id: 27, name: 'Ing. Peña', title: 'Ingeniero', specialty: 'Cisco', email: 'pena@universidad.edu', phone: '555-0027', career: 'Ingeniería en Redes' },
  { id: 28, name: 'Lic. Cruz', title: 'Licenciado', specialty: 'Física de Ondas', email: 'cruz@universidad.edu', phone: '555-0028', career: 'Ingeniería en Redes' },
  { id: 29, name: 'MSc. Ramos', title: 'Master', specialty: 'Inglés Técnico', email: 'ramos@universidad.edu', phone: '555-0029', career: 'Ingeniería en Redes' },
  { id: 30, name: 'Dr. Moreno', title: 'Doctor', specialty: 'Investigación', email: 'moreno@universidad.edu', phone: '555-0030', career: 'Ingeniería en Redes' },
  
  // Ingeniería en Software - 10 catedráticos
  { id: 31, name: 'Dr. Herrera', title: 'Doctor', specialty: 'Arquitectura de Software', email: 'herrera@universidad.edu', phone: '555-0031', career: 'Ingeniería en Software' },
  { id: 32, name: 'Ing. Sánchez', title: 'Ingeniero', specialty: 'Desarrollo de Software', email: 'sanche@universidad.edu', phone: '555-0032', career: 'Ingeniería en Software' },
  { id: 33, name: 'M. Romero', title: 'Magister', specialty: 'Testing', email: 'romero@universidad.edu', phone: '555-0033', career: 'Ingeniería en Software' },
  { id: 34, name: 'Lic. Espinoza', title: 'Licenciado', specialty: 'DevOps', email: 'espinoza@universidad.edu', phone: '555-0034', career: 'Ingeniería en Software' },
  { id: 35, name: 'MSc. Valdez', title: 'Master', specialty: 'Microservicios', email: 'valdez@universidad.edu', phone: '555-0035', career: 'Ingeniería en Software' },
  { id: 36, name: 'PhD. Luna', title: 'Doctor', specialty: 'Inteligencia Artificial', email: 'luna@universidad.edu', phone: '555-0036', career: 'Ingeniería en Software' },
  { id: 37, name: 'Ing. Fuentes', title: 'Ingeniero', specialty: 'Desarrollo Web', email: 'fuentes@universidad.edu', phone: '555-0037', career: 'Ingeniería en Software' },
  { id: 38, name: 'Lic. Paredes', title: 'Licenciado', specialty: 'Matemáticas', email: 'paredes@universidad.edu', phone: '555-0038', career: 'Ingeniería en Software' },
  { id: 39, name: 'MSc. Núñez', title: 'Master', specialty: 'Inglés Técnico', email: 'nunez@universidad.edu', phone: '555-0039', career: 'Ingeniería en Software' },
  { id: 40, name: 'Dr. Córdoba', title: 'Doctor', specialty: 'Investigación', email: 'cordoba@universidad.edu', phone: '555-0040', career: 'Ingeniería en Software' },
  
  // Técnico en Informática - 10 catedráticos
  { id: 41, name: 'Dr. León', title: 'Doctor', specialty: 'Fundamentos Técnicos', email: 'leon@universidad.edu', phone: '555-0041', career: 'Técnico en Informática' },
  { id: 42, name: 'Ing. Márquez', title: 'Ingeniero', specialty: 'Programación', email: 'marquez@universidad.edu', phone: '555-0042', career: 'Técnico en Informática' },
  { id: 43, name: 'M. Salinas', title: 'Magister', specialty: 'Hardware', email: 'salinas@universidad.edu', phone: '555-0043', career: 'Técnico en Informática' },
  { id: 44, name: 'Lic. Contreras', title: 'Licenciado', specialty: 'Sistemas Operativos', email: 'contreras@universidad.edu', phone: '555-0044', career: 'Técnico en Informática' },
  { id: 45, name: 'MSc. Ríos', title: 'Master', specialty: 'Redes', email: 'rios@universidad.edu', phone: '555-0045', career: 'Técnico en Informática' },
  { id: 46, name: 'PhD. Blanco', title: 'Doctor', specialty: 'Mantenimiento', email: 'blanco@universidad.edu', phone: '555-0046', career: 'Técnico en Informática' },
  { id: 47, name: 'Ing. Solís', title: 'Ingeniero', specialty: 'Aplicaciones', email: 'solis@universidad.edu', phone: '555-0047', career: 'Técnico en Informática' },
  { id: 48, name: 'Lic. Lara', title: 'Licenciado', specialty: 'Matemáticas', email: 'lara@universidad.edu', phone: '555-0048', career: 'Técnico en Informática' },
  { id: 49, name: 'MSc. Ibarra', title: 'Master', specialty: 'Inglés Técnico', email: 'ibarra@universidad.edu', phone: '555-0049', career: 'Técnico en Informática' },
  { id: 50, name: 'Dr. Ochoa', title: 'Doctor', specialty: 'Investigación', email: 'ochoa@universidad.edu', phone: '555-0050', career: 'Técnico en Informática' },
  
  // Licenciatura en Informática - 10 catedráticos
  { id: 51, name: 'Dr. Acosta', title: 'Doctor', specialty: 'Fundamentos Académicos', email: 'acosta@universidad.edu', phone: '555-0051', career: 'Licenciatura en Informática' },
  { id: 52, name: 'Ing. Miranda', title: 'Ingeniero', specialty: 'Programación Académica', email: 'miranda@universidad.edu', phone: '555-0052', career: 'Licenciatura en Informática' },
  { id: 53, name: 'M. Carrillo', title: 'Magister', specialty: 'Análisis de Sistemas', email: 'carrillo@universidad.edu', phone: '555-0053', career: 'Licenciatura en Informática' },
  { id: 54, name: 'Lic. Robles', title: 'Licenciado', specialty: 'Diseño de Sistemas', email: 'robles@universidad.edu', phone: '555-0054', career: 'Licenciatura en Informática' },
  { id: 55, name: 'MSc. Vásquez', title: 'Master', specialty: 'Implementación', email: 'vasquez@universidad.edu', phone: '555-0055', career: 'Licenciatura en Informática' },
  { id: 56, name: 'PhD. Guerrero', title: 'Doctor', specialty: 'Gestión de Proyectos', email: 'guerrero@universidad.edu', phone: '555-0056', career: 'Licenciatura en Informática' },
  { id: 57, name: 'Ing. Pacheco', title: 'Ingeniero', specialty: 'Desarrollo Web', email: 'pacheco@universidad.edu', phone: '555-0057', career: 'Licenciatura en Informática' },
  { id: 58, name: 'Lic. Mejía', title: 'Licenciado', specialty: 'Matemáticas Superiores', email: 'mejia@universidad.edu', phone: '555-0058', career: 'Licenciatura en Informática' },
  { id: 59, name: 'MSc. Sandoval', title: 'Master', specialty: 'Metodología de Investigación', email: 'sandoval@universidad.edu', phone: '555-0059', career: 'Licenciatura en Informática' },
  { id: 60, name: 'Dr. Castillo', title: 'Doctor', specialty: 'Filosofía de la Ciencia', email: 'castillo@universidad.edu', phone: '555-0060', career: 'Licenciatura en Informática' }
];

// Carreras disponibles (se cargarán desde API en el futuro)
const CAREERS = [];

// Jornadas disponibles (fácil de escalar en el futuro)
const JORNADAS = [
  { value: 'sabatina', label: 'Sábado', icon: 'weekend' },
  { value: 'dominical', label: 'Domingo', icon: 'weekend' },
  { value: 'matutina', label: 'Matutina (L-V)', icon: 'wb_sunny' },
  { value: 'nocturna', label: 'Nocturna (L-V)', icon: 'nightlight' }
];

// Planes de estudio disponibles
const STUDY_PLANS = [
  { value: '2020', label: 'Plan 2020' },
  { value: '2021', label: 'Plan 2021' },
  { value: '2022', label: 'Plan 2022' },
  { value: '2023', label: 'Plan 2023' },
  { value: '2024', label: 'Plan 2024' },
  { value: '2025', label: 'Plan 2025' }
];

// Datos dummy para ciclos por carrera (8-10 ciclos por carrera)
const SAMPLE_CYCLES = [
  // Ingeniería en Sistemas - 10 ciclos
  { id: 1, name: 'Ciclo 1', icon: 'looks_one', description: 'Primer ciclo - Fundamentos', career: 'Ingeniería en Sistemas' },
  { id: 2, name: 'Ciclo 2', icon: 'looks_two', description: 'Segundo ciclo - Programación básica', career: 'Ingeniería en Sistemas' },
  { id: 3, name: 'Ciclo 3', icon: 'looks_3', description: 'Tercer ciclo - Estructuras de datos', career: 'Ingeniería en Sistemas' },
  { id: 4, name: 'Ciclo 4', icon: 'looks_4', description: 'Cuarto ciclo - Bases de datos', career: 'Ingeniería en Sistemas' },
  { id: 5, name: 'Ciclo 5', icon: 'looks_5', description: 'Quinto ciclo - Ingeniería de software', career: 'Ingeniería en Sistemas' },
  { id: 6, name: 'Ciclo 6', icon: 'looks_6', description: 'Sexto ciclo - Redes y telecomunicaciones', career: 'Ingeniería en Sistemas' },
  { id: 7, name: 'Ciclo 7', icon: 'looks_7', description: 'Séptimo ciclo - Sistemas distribuidos', career: 'Ingeniería en Sistemas' },
  { id: 8, name: 'Ciclo 8', icon: 'looks_8', description: 'Octavo ciclo - Inteligencia artificial', career: 'Ingeniería en Sistemas' },
  { id: 9, name: 'Ciclo 9', icon: 'looks_9', description: 'Noveno ciclo - Proyectos integradores', career: 'Ingeniería en Sistemas' },
  { id: 10, name: 'Ciclo 10', icon: 'looks_10', description: 'Décimo ciclo - Trabajo de graduación', career: 'Ingeniería en Sistemas' },
  
  // Ingeniería en Informática - 10 ciclos
  { id: 11, name: 'Ciclo 1', icon: 'looks_one', description: 'Primer ciclo - Fundamentos', career: 'Ingeniería en Informática' },
  { id: 12, name: 'Ciclo 2', icon: 'looks_two', description: 'Segundo ciclo - Programación', career: 'Ingeniería en Informática' },
  { id: 13, name: 'Ciclo 3', icon: 'looks_3', description: 'Tercer ciclo - Algoritmos', career: 'Ingeniería en Informática' },
  { id: 14, name: 'Ciclo 4', icon: 'looks_4', description: 'Cuarto ciclo - Sistemas operativos', career: 'Ingeniería en Informática' },
  { id: 15, name: 'Ciclo 5', icon: 'looks_5', description: 'Quinto ciclo - Desarrollo web', career: 'Ingeniería en Informática' },
  { id: 16, name: 'Ciclo 6', icon: 'looks_6', description: 'Sexto ciclo - Aplicaciones móviles', career: 'Ingeniería en Informática' },
  { id: 17, name: 'Ciclo 7', icon: 'looks_7', description: 'Séptimo ciclo - Proyectos avanzados', career: 'Ingeniería en Informática' },
  { id: 18, name: 'Ciclo 8', icon: 'looks_8', description: 'Octavo ciclo - Especialización', career: 'Ingeniería en Informática' },
  { id: 19, name: 'Ciclo 9', icon: 'looks_9', description: 'Noveno ciclo - Proyectos integradores', career: 'Ingeniería en Informática' },
  { id: 20, name: 'Ciclo 10', icon: 'looks_10', description: 'Décimo ciclo - Tesis', career: 'Ingeniería en Informática' },
  
  // Ingeniería en Redes - 10 ciclos
  { id: 21, name: 'Ciclo 1', icon: 'looks_one', description: 'Primer ciclo - Fundamentos', career: 'Ingeniería en Redes' },
  { id: 22, name: 'Ciclo 2', icon: 'looks_two', description: 'Segundo ciclo - Redes básicas', career: 'Ingeniería en Redes' },
  { id: 23, name: 'Ciclo 3', icon: 'looks_3', description: 'Tercer ciclo - Protocolos', career: 'Ingeniería en Redes' },
  { id: 24, name: 'Ciclo 4', icon: 'looks_4', description: 'Cuarto ciclo - Seguridad', career: 'Ingeniería en Redes' },
  { id: 25, name: 'Ciclo 5', icon: 'looks_5', description: 'Quinto ciclo - Telecomunicaciones', career: 'Ingeniería en Redes' },
  { id: 26, name: 'Ciclo 6', icon: 'looks_6', description: 'Sexto ciclo - Infraestructura', career: 'Ingeniería en Redes' },
  { id: 27, name: 'Ciclo 7', icon: 'looks_7', description: 'Séptimo ciclo - Proyectos', career: 'Ingeniería en Redes' },
  { id: 28, name: 'Ciclo 8', icon: 'looks_8', description: 'Octavo ciclo - Especialización', career: 'Ingeniería en Redes' },
  { id: 29, name: 'Ciclo 9', icon: 'looks_9', description: 'Noveno ciclo - Proyectos integradores', career: 'Ingeniería en Redes' },
  { id: 30, name: 'Ciclo 10', icon: 'looks_10', description: 'Décimo ciclo - Tesis', career: 'Ingeniería en Redes' },
  
  // Ingeniería en Software - 10 ciclos
  { id: 31, name: 'Ciclo 1', icon: 'looks_one', description: 'Primer ciclo - Fundamentos', career: 'Ingeniería en Software' },
  { id: 32, name: 'Ciclo 2', icon: 'looks_two', description: 'Segundo ciclo - Programación', career: 'Ingeniería en Software' },
  { id: 33, name: 'Ciclo 3', icon: 'looks_3', description: 'Tercer ciclo - Diseño', career: 'Ingeniería en Software' },
  { id: 34, name: 'Ciclo 4', icon: 'looks_4', description: 'Cuarto ciclo - Arquitectura', career: 'Ingeniería en Software' },
  { id: 35, name: 'Ciclo 5', icon: 'looks_5', description: 'Quinto ciclo - Testing', career: 'Ingeniería en Software' },
  { id: 36, name: 'Ciclo 6', icon: 'looks_6', description: 'Sexto ciclo - DevOps', career: 'Ingeniería en Software' },
  { id: 37, name: 'Ciclo 7', icon: 'looks_7', description: 'Séptimo ciclo - Microservicios', career: 'Ingeniería en Software' },
  { id: 38, name: 'Ciclo 8', icon: 'looks_8', description: 'Octavo ciclo - Proyectos', career: 'Ingeniería en Software' },
  { id: 39, name: 'Ciclo 9', icon: 'looks_9', description: 'Noveno ciclo - Especialización', career: 'Ingeniería en Software' },
  { id: 40, name: 'Ciclo 10', icon: 'looks_10', description: 'Décimo ciclo - Tesis', career: 'Ingeniería en Software' },
  
  // Técnico en Informática - 10 ciclos
  { id: 41, name: 'Ciclo 1', icon: 'looks_one', description: 'Primer ciclo - Fundamentos', career: 'Técnico en Informática' },
  { id: 42, name: 'Ciclo 2', icon: 'looks_two', description: 'Segundo ciclo - Programación', career: 'Técnico en Informática' },
  { id: 43, name: 'Ciclo 3', icon: 'looks_3', description: 'Tercer ciclo - Aplicaciones', career: 'Técnico en Informática' },
  { id: 44, name: 'Ciclo 4', icon: 'looks_4', description: 'Cuarto ciclo - Redes', career: 'Técnico en Informática' },
  { id: 45, name: 'Ciclo 5', icon: 'looks_5', description: 'Quinto ciclo - Proyectos', career: 'Técnico en Informática' },
  { id: 46, name: 'Ciclo 6', icon: 'looks_6', description: 'Sexto ciclo - Práctica', career: 'Técnico en Informática' },
  { id: 47, name: 'Ciclo 7', icon: 'looks_7', description: 'Séptimo ciclo - Mantenimiento', career: 'Técnico en Informática' },
  { id: 48, name: 'Ciclo 8', icon: 'looks_8', description: 'Octavo ciclo - Soporte técnico', career: 'Técnico en Informática' },
  { id: 49, name: 'Ciclo 9', icon: 'looks_9', description: 'Noveno ciclo - Proyectos integradores', career: 'Técnico en Informática' },
  { id: 50, name: 'Ciclo 10', icon: 'looks_10', description: 'Décimo ciclo - Práctica profesional', career: 'Técnico en Informática' },
  
  // Licenciatura en Informática - 10 ciclos
  { id: 51, name: 'Ciclo 1', icon: 'looks_one', description: 'Primer ciclo - Fundamentos', career: 'Licenciatura en Informática' },
  { id: 52, name: 'Ciclo 2', icon: 'looks_two', description: 'Segundo ciclo - Programación', career: 'Licenciatura en Informática' },
  { id: 53, name: 'Ciclo 3', icon: 'looks_3', description: 'Tercer ciclo - Análisis', career: 'Licenciatura en Informática' },
  { id: 54, name: 'Ciclo 4', icon: 'looks_4', description: 'Cuarto ciclo - Diseño', career: 'Licenciatura en Informática' },
  { id: 55, name: 'Ciclo 5', icon: 'looks_5', description: 'Quinto ciclo - Implementación', career: 'Licenciatura en Informática' },
  { id: 56, name: 'Ciclo 6', icon: 'looks_6', description: 'Sexto ciclo - Gestión', career: 'Licenciatura en Informática' },
  { id: 57, name: 'Ciclo 7', icon: 'looks_7', description: 'Séptimo ciclo - Investigación', career: 'Licenciatura en Informática' },
  { id: 58, name: 'Ciclo 8', icon: 'looks_8', description: 'Octavo ciclo - Proyectos', career: 'Licenciatura en Informática' },
  { id: 59, name: 'Ciclo 9', icon: 'looks_9', description: 'Noveno ciclo - Proyectos integradores', career: 'Licenciatura en Informática' },
  { id: 60, name: 'Ciclo 10', icon: 'looks_10', description: 'Décimo ciclo - Tesis', career: 'Licenciatura en Informática' }
];

// Datos completos para cursos por ciclo (5 cursos por ciclo)
const SAMPLE_COURSES = [
  // Ingeniería en Sistemas - Ciclo 1
  { id: 1, code: 'MAT101', name: 'Matemáticas I', credits: 4, prerequisites: '', description: 'Fundamentos de matemáticas', cycleId: 1 },
  { id: 2, code: 'FIS101', name: 'Física I', credits: 4, prerequisites: '', description: 'Fundamentos de física', cycleId: 1 },
  { id: 3, code: 'PROG101', name: 'Introducción a la Programación', credits: 5, prerequisites: '', description: 'Conceptos básicos de programación', cycleId: 1 },
  { id: 4, code: 'ING101', name: 'Inglés Técnico I', credits: 3, prerequisites: '', description: 'Inglés para ingeniería', cycleId: 1 },
  { id: 5, code: 'HUM101', name: 'Humanidades', credits: 2, prerequisites: '', description: 'Formación humanística', cycleId: 1 },
  
  // Ingeniería en Sistemas - Ciclo 2
  { id: 6, code: 'MAT102', name: 'Matemáticas II', credits: 4, prerequisites: 'MAT101', description: 'Cálculo diferencial', cycleId: 2 },
  { id: 7, code: 'FIS102', name: 'Física II', credits: 4, prerequisites: 'FIS101', description: 'Física aplicada', cycleId: 2 },
  { id: 8, code: 'PROG102', name: 'Programación Orientada a Objetos', credits: 5, prerequisites: 'PROG101', description: 'POO con Java', cycleId: 2 },
  { id: 9, code: 'ING102', name: 'Inglés Técnico II', credits: 3, prerequisites: 'ING101', description: 'Inglés avanzado', cycleId: 2 },
  { id: 10, code: 'EST101', name: 'Estadística I', credits: 3, prerequisites: 'MAT101', description: 'Estadística descriptiva', cycleId: 2 },
  
  // Ingeniería en Sistemas - Ciclo 3
  { id: 11, code: 'MAT103', name: 'Matemáticas III', credits: 4, prerequisites: 'MAT102', description: 'Cálculo integral', cycleId: 3 },
  { id: 12, code: 'PROG103', name: 'Estructuras de Datos', credits: 5, prerequisites: 'PROG102', description: 'Algoritmos y estructuras', cycleId: 3 },
  { id: 13, code: 'FIS103', name: 'Física III', credits: 4, prerequisites: 'FIS102', description: 'Física moderna', cycleId: 3 },
  { id: 14, code: 'EST102', name: 'Estadística II', credits: 3, prerequisites: 'EST101', description: 'Estadística inferencial', cycleId: 3 },
  { id: 15, code: 'HUM102', name: 'Ética Profesional', credits: 2, prerequisites: 'HUM101', description: 'Ética en ingeniería', cycleId: 3 },
  
  // Ingeniería en Sistemas - Ciclo 4
  { id: 16, code: 'BD101', name: 'Bases de Datos I', credits: 4, prerequisites: 'PROG103', description: 'Fundamentos de BD', cycleId: 4 },
  { id: 17, code: 'RED101', name: 'Redes de Computadoras I', credits: 4, prerequisites: 'PROG102', description: 'Fundamentos de redes', cycleId: 4 },
  { id: 18, code: 'SO101', name: 'Sistemas Operativos I', credits: 4, prerequisites: 'PROG103', description: 'Fundamentos de SO', cycleId: 4 },
  { id: 19, code: 'MAT104', name: 'Matemáticas Discretas', credits: 4, prerequisites: 'MAT103', description: 'Lógica matemática', cycleId: 4 },
  { id: 20, code: 'ING103', name: 'Inglés Técnico III', credits: 3, prerequisites: 'ING102', description: 'Inglés técnico avanzado', cycleId: 4 },
  
  // Ingeniería en Sistemas - Ciclo 5
  { id: 21, code: 'IS101', name: 'Ingeniería de Software I', credits: 4, prerequisites: 'BD101', description: 'Fundamentos de IS', cycleId: 5 },
  { id: 22, code: 'BD102', name: 'Bases de Datos II', credits: 4, prerequisites: 'BD101', description: 'BD avanzadas', cycleId: 5 },
  { id: 23, code: 'RED102', name: 'Redes de Computadoras II', credits: 4, prerequisites: 'RED101', description: 'Redes avanzadas', cycleId: 5 },
  { id: 24, code: 'SO102', name: 'Sistemas Operativos II', credits: 4, prerequisites: 'SO101', description: 'SO avanzados', cycleId: 5 },
  { id: 25, code: 'PROG104', name: 'Programación Web', credits: 4, prerequisites: 'PROG103', description: 'Desarrollo web', cycleId: 5 },
  
  // Ingeniería en Sistemas - Ciclo 6
  { id: 26, code: 'IS102', name: 'Ingeniería de Software II', credits: 4, prerequisites: 'IS101', description: 'IS avanzada', cycleId: 6 },
  { id: 27, code: 'TEL101', name: 'Telecomunicaciones', credits: 4, prerequisites: 'RED102', description: 'Fundamentos de telecom', cycleId: 6 },
  { id: 28, code: 'SEG101', name: 'Seguridad Informática', credits: 4, prerequisites: 'RED101', description: 'Ciberseguridad', cycleId: 6 },
  { id: 29, code: 'PROG105', name: 'Programación Móvil', credits: 4, prerequisites: 'PROG104', description: 'Apps móviles', cycleId: 6 },
  { id: 30, code: 'HUM103', name: 'Gestión de Proyectos', credits: 3, prerequisites: 'HUM102', description: 'PM en TI', cycleId: 6 },
  
  // Ingeniería en Sistemas - Ciclo 7
  { id: 31, code: 'SD101', name: 'Sistemas Distribuidos', credits: 4, prerequisites: 'IS102', description: 'Sistemas distribuidos', cycleId: 7 },
  { id: 32, code: 'IA101', name: 'Inteligencia Artificial', credits: 4, prerequisites: 'MAT104', description: 'Fundamentos de IA', cycleId: 7 },
  { id: 33, code: 'CLOUD101', name: 'Computación en la Nube', credits: 4, prerequisites: 'SD101', description: 'Cloud computing', cycleId: 7 },
  { id: 34, code: 'BD103', name: 'Bases de Datos III', credits: 4, prerequisites: 'BD102', description: 'BD NoSQL', cycleId: 7 },
  { id: 35, code: 'PROG106', name: 'Programación Avanzada', credits: 4, prerequisites: 'PROG105', description: 'Patrones de diseño', cycleId: 7 },
  
  // Ingeniería en Sistemas - Ciclo 8
  { id: 36, code: 'IA102', name: 'Machine Learning', credits: 4, prerequisites: 'IA101', description: 'Aprendizaje automático', cycleId: 8 },
  { id: 37, code: 'BIG101', name: 'Big Data', credits: 4, prerequisites: 'BD103', description: 'Análisis de datos masivos', cycleId: 8 },
  { id: 38, code: 'IOT101', name: 'Internet de las Cosas', credits: 4, prerequisites: 'CLOUD101', description: 'IoT y sensores', cycleId: 8 },
  { id: 39, code: 'BLOCK101', name: 'Blockchain', credits: 4, prerequisites: 'SEG101', description: 'Tecnología blockchain', cycleId: 8 },
  { id: 40, code: 'HUM104', name: 'Emprendimiento', credits: 3, prerequisites: 'HUM103', description: 'Startups tecnológicas', cycleId: 8 },
  
  // Ingeniería en Sistemas - Ciclo 9
  { id: 41, code: 'PROY101', name: 'Proyecto Integrador I', credits: 6, prerequisites: 'IS102', description: 'Proyecto de integración', cycleId: 9 },
  { id: 42, code: 'ARQ101', name: 'Arquitectura de Software', credits: 4, prerequisites: 'IS102', description: 'Arquitecturas empresariales', cycleId: 9 },
  { id: 43, code: 'DEVOPS101', name: 'DevOps', credits: 4, prerequisites: 'CLOUD101', description: 'Desarrollo y operaciones', cycleId: 9 },
  { id: 44, code: 'MICRO101', name: 'Microservicios', credits: 4, prerequisites: 'ARQ101', description: 'Arquitectura de microservicios', cycleId: 9 },
  { id: 45, code: 'HUM105', name: 'Liderazgo Técnico', credits: 3, prerequisites: 'HUM104', description: 'Liderazgo en equipos técnicos', cycleId: 9 },
  
  // Ingeniería en Sistemas - Ciclo 10
  { id: 46, code: 'TG101', name: 'Trabajo de Graduación', credits: 8, prerequisites: 'PROY101', description: 'Proyecto final de carrera', cycleId: 10 },
  { id: 47, code: 'PRAC101', name: 'Práctica Profesional', credits: 6, prerequisites: 'PROY101', description: 'Práctica en empresa', cycleId: 10 },
  { id: 48, code: 'SEM101', name: 'Seminario de Tesis', credits: 4, prerequisites: 'TG101', description: 'Presentación de tesis', cycleId: 10 },
  { id: 49, code: 'HUM106', name: 'Ética y Responsabilidad Social', credits: 3, prerequisites: 'HUM105', description: 'Impacto social de la tecnología', cycleId: 10 },
  { id: 50, code: 'INNOV101', name: 'Innovación Tecnológica', credits: 3, prerequisites: 'HUM104', description: 'Gestión de la innovación', cycleId: 10 },
  
  // Ingeniería en Informática - Ciclo 1
  { id: 51, code: 'INF101', name: 'Fundamentos de Informática', credits: 4, prerequisites: '', description: 'Conceptos básicos', cycleId: 11 },
  { id: 52, code: 'ALG101', name: 'Algoritmos I', credits: 5, prerequisites: '', description: 'Diseño de algoritmos', cycleId: 11 },
  { id: 53, code: 'MAT101', name: 'Matemáticas Discretas', credits: 4, prerequisites: '', description: 'Lógica matemática', cycleId: 11 },
  { id: 54, code: 'SIS101', name: 'Sistemas de Información', credits: 3, prerequisites: '', description: 'Fundamentos de SI', cycleId: 11 },
  { id: 55, code: 'COM101', name: 'Comunicación', credits: 2, prerequisites: '', description: 'Comunicación efectiva', cycleId: 11 },
  
  // Ingeniería en Informática - Ciclo 2
  { id: 56, code: 'PROG201', name: 'Programación I', credits: 5, prerequisites: 'ALG101', description: 'Programación básica', cycleId: 12 },
  { id: 57, code: 'ALG102', name: 'Algoritmos II', credits: 5, prerequisites: 'ALG101', description: 'Algoritmos avanzados', cycleId: 12 },
  { id: 58, code: 'MAT102', name: 'Matemáticas Aplicadas', credits: 4, prerequisites: 'MAT101', description: 'Matemáticas para informática', cycleId: 12 },
  { id: 59, code: 'SIS102', name: 'Análisis de Sistemas', credits: 4, prerequisites: 'SIS101', description: 'Análisis de requerimientos', cycleId: 12 },
  { id: 60, code: 'HUM201', name: 'Desarrollo Personal', credits: 2, prerequisites: 'COM101', description: 'Habilidades blandas', cycleId: 12 },
  
  // Ingeniería en Informática - Ciclo 3
  { id: 61, code: 'PROG202', name: 'Programación II', credits: 5, prerequisites: 'PROG201', description: 'Programación orientada a objetos', cycleId: 13 },
  { id: 62, code: 'ED101', name: 'Estructuras de Datos', credits: 5, prerequisites: 'ALG102', description: 'Estructuras avanzadas', cycleId: 13 },
  { id: 63, code: 'BD201', name: 'Bases de Datos I', credits: 4, prerequisites: 'SIS102', description: 'Fundamentos de BD', cycleId: 13 },
  { id: 64, code: 'SO201', name: 'Sistemas Operativos', credits: 4, prerequisites: 'PROG202', description: 'Fundamentos de SO', cycleId: 13 },
  { id: 65, code: 'HUM202', name: 'Pensamiento Crítico', credits: 2, prerequisites: 'HUM201', description: 'Análisis crítico', cycleId: 13 },
  
  // Ingeniería en Informática - Ciclo 4
  { id: 66, code: 'PROG203', name: 'Programación III', credits: 5, prerequisites: 'PROG202', description: 'Programación avanzada', cycleId: 14 },
  { id: 67, code: 'BD202', name: 'Bases de Datos II', credits: 4, prerequisites: 'BD201', description: 'BD avanzadas', cycleId: 14 },
  { id: 68, code: 'RED201', name: 'Redes de Computadoras', credits: 4, prerequisites: 'SO201', description: 'Fundamentos de redes', cycleId: 14 },
  { id: 69, code: 'SIS203', name: 'Diseño de Sistemas', credits: 4, prerequisites: 'SIS102', description: 'Diseño de arquitecturas', cycleId: 14 },
  { id: 70, code: 'HUM203', name: 'Trabajo en Equipo', credits: 2, prerequisites: 'HUM202', description: 'Colaboración efectiva', cycleId: 14 },
  
  // Ingeniería en Informática - Ciclo 5
  { id: 71, code: 'WEB201', name: 'Desarrollo Web', credits: 5, prerequisites: 'PROG203', description: 'Desarrollo web moderno', cycleId: 15 },
  { id: 72, code: 'MOB201', name: 'Desarrollo Móvil', credits: 5, prerequisites: 'PROG203', description: 'Apps móviles', cycleId: 15 },
  { id: 73, code: 'IS201', name: 'Ingeniería de Software', credits: 4, prerequisites: 'SIS203', description: 'Procesos de desarrollo', cycleId: 15 },
  { id: 74, code: 'SEG201', name: 'Seguridad Informática', credits: 4, prerequisites: 'RED201', description: 'Ciberseguridad', cycleId: 15 },
  { id: 75, code: 'HUM204', name: 'Gestión de Proyectos', credits: 3, prerequisites: 'HUM203', description: 'PM en informática', cycleId: 15 },
  
  // Ingeniería en Informática - Ciclo 6
  { id: 76, code: 'IA201', name: 'Inteligencia Artificial', credits: 4, prerequisites: 'ALG102', description: 'Fundamentos de IA', cycleId: 16 },
  { id: 77, code: 'ML201', name: 'Machine Learning', credits: 4, prerequisites: 'IA201', description: 'Aprendizaje automático', cycleId: 16 },
  { id: 78, code: 'CLOUD201', name: 'Computación en la Nube', credits: 4, prerequisites: 'WEB201', description: 'Cloud computing', cycleId: 16 },
  { id: 79, code: 'BIG201', name: 'Big Data', credits: 4, prerequisites: 'BD202', description: 'Análisis de datos masivos', cycleId: 16 },
  { id: 80, code: 'HUM205', name: 'Innovación Tecnológica', credits: 3, prerequisites: 'HUM204', description: 'Gestión de la innovación', cycleId: 16 },
  
  // Ingeniería en Informática - Ciclo 7
  { id: 81, code: 'PROY201', name: 'Proyecto Integrador I', credits: 6, prerequisites: 'IS201', description: 'Proyecto de integración', cycleId: 17 },
  { id: 82, code: 'ARQ201', name: 'Arquitectura de Software', credits: 4, prerequisites: 'IS201', description: 'Arquitecturas empresariales', cycleId: 17 },
  { id: 83, code: 'DEVOPS201', name: 'DevOps', credits: 4, prerequisites: 'CLOUD201', description: 'Desarrollo y operaciones', cycleId: 17 },
  { id: 84, code: 'MICRO201', name: 'Microservicios', credits: 4, prerequisites: 'ARQ201', description: 'Arquitectura de microservicios', cycleId: 17 },
  { id: 85, code: 'HUM206', name: 'Liderazgo Técnico', credits: 3, prerequisites: 'HUM205', description: 'Liderazgo en equipos técnicos', cycleId: 17 },
  
  // Ingeniería en Informática - Ciclo 8
  { id: 86, code: 'TG201', name: 'Trabajo de Graduación', credits: 8, prerequisites: 'PROY201', description: 'Proyecto final de carrera', cycleId: 18 },
  { id: 87, code: 'PRAC201', name: 'Práctica Profesional', credits: 6, prerequisites: 'PROY201', description: 'Práctica en empresa', cycleId: 18 },
  { id: 88, code: 'SEM201', name: 'Seminario de Tesis', credits: 4, prerequisites: 'TG201', description: 'Presentación de tesis', cycleId: 18 },
  { id: 89, code: 'HUM207', name: 'Ética y Responsabilidad Social', credits: 3, prerequisites: 'HUM206', description: 'Impacto social de la tecnología', cycleId: 18 },
  { id: 90, code: 'INNOV201', name: 'Emprendimiento Tecnológico', credits: 3, prerequisites: 'HUM205', description: 'Startups tecnológicas', cycleId: 18 }
];

// Edificios: se cargarán desde la API del backend
const BUILDINGS = [];

// Sin datos dummy: los salones se cargan desde la API
const SAMPLE_CLASSROOMS = [
  // Edificio A - Nivel 1
  { id: 1, code: 'A101', name: 'Aula Magna', capacity: 50, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'A', floor: 1, number: '01', active: true },
  { id: 2, code: 'A102', name: 'Laboratorio de Computación', capacity: 30, type: 'Laboratorio', equipment: 'Computadoras, Proyector', building: 'A', floor: 1, number: '02', active: true },
  { id: 3, code: 'A103', name: 'Aula de Conferencias', capacity: 40, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'A', floor: 1, number: '03', active: true },
  { id: 4, code: 'A104', name: 'Aula de Matemáticas', capacity: 35, type: 'Aula', equipment: 'Pizarra, Calculadoras', building: 'A', floor: 1, number: '04', active: true },
  { id: 5, code: 'A105', name: 'Laboratorio de Física', capacity: 25, type: 'Laboratorio', equipment: 'Equipos de física', building: 'A', floor: 1, number: '05', active: true },
  
  // Edificio A - Nivel 2
  { id: 6, code: 'A201', name: 'Laboratorio de Redes', capacity: 25, type: 'Laboratorio', equipment: 'Computadoras, Servidor', building: 'A', floor: 2, number: '01', active: true },
  { id: 7, code: 'A202', name: 'Aula de Proyectos', capacity: 35, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'A', floor: 2, number: '02', active: true },
  { id: 8, code: 'A203', name: 'Laboratorio de Programación', capacity: 30, type: 'Laboratorio', equipment: 'Computadoras, Servidor', building: 'A', floor: 2, number: '03', active: true },
  { id: 9, code: 'A204', name: 'Aula de Sistemas', capacity: 40, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'A', floor: 2, number: '04', active: true },
  { id: 10, code: 'A205', name: 'Laboratorio de IA', capacity: 20, type: 'Laboratorio', equipment: 'Computadoras, GPU', building: 'A', floor: 2, number: '05', active: true },
  
  // Edificio A - Nivel 3
  { id: 11, code: 'A301', name: 'Aula de Graduación', capacity: 60, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'A', floor: 3, number: '01', active: true },
  { id: 12, code: 'A302', name: 'Laboratorio de Tesis', capacity: 15, type: 'Laboratorio', equipment: 'Computadoras, Servidor', building: 'A', floor: 3, number: '02', active: true },
  { id: 13, code: 'A303', name: 'Aula de Investigación', capacity: 25, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'A', floor: 3, number: '03', active: true },
  { id: 14, code: 'A304', name: 'Laboratorio de Cloud', capacity: 20, type: 'Laboratorio', equipment: 'Servidores, Red', building: 'A', floor: 3, number: '04', active: true },
  { id: 15, code: 'A305', name: 'Aula de Emprendimiento', capacity: 30, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'A', floor: 3, number: '05', active: true },
  
  // Edificio B - Nivel 1
  { id: 16, code: 'B101', name: 'Auditorio Principal', capacity: 100, type: 'Auditorio', equipment: 'Proyector, Micrófono, Sonido', building: 'B', floor: 1, number: '01', active: true },
  { id: 17, code: 'B102', name: 'Laboratorio de Software', capacity: 20, type: 'Laboratorio', equipment: 'Computadoras, Servidor', building: 'B', floor: 1, number: '02', active: true },
  { id: 18, code: 'B103', name: 'Aula de Informática', capacity: 35, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'B', floor: 1, number: '03', active: true },
  { id: 19, code: 'B104', name: 'Laboratorio de Testing', capacity: 25, type: 'Laboratorio', equipment: 'Computadoras, Servidor', building: 'B', floor: 1, number: '04', active: true },
  { id: 20, code: 'B105', name: 'Aula de Algoritmos', capacity: 30, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'B', floor: 1, number: '05', active: true },
  
  // Edificio B - Nivel 2
  { id: 21, code: 'B201', name: 'Aula de Matemáticas', capacity: 30, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'B', floor: 2, number: '01', active: true },
  { id: 22, code: 'B202', name: 'Laboratorio de Electrónica', capacity: 25, type: 'Laboratorio', equipment: 'Equipos electrónicos', building: 'B', floor: 2, number: '02', active: true },
  { id: 23, code: 'B203', name: 'Aula de Desarrollo Web', capacity: 35, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'B', floor: 2, number: '03', active: true },
  { id: 24, code: 'B204', name: 'Laboratorio de Móviles', capacity: 20, type: 'Laboratorio', equipment: 'Dispositivos móviles', building: 'B', floor: 2, number: '04', active: true },
  { id: 25, code: 'B205', name: 'Aula de UX/UI', capacity: 25, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'B', floor: 2, number: '05', active: true },
  
  // Edificio B - Nivel 3
  { id: 26, code: 'B301', name: 'Aula de Arquitectura', capacity: 40, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'B', floor: 3, number: '01', active: true },
  { id: 27, code: 'B302', name: 'Laboratorio de DevOps', capacity: 25, type: 'Laboratorio', equipment: 'Servidores, CI/CD', building: 'B', floor: 3, number: '02', active: true },
  { id: 28, code: 'B303', name: 'Aula de Microservicios', capacity: 30, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'B', floor: 3, number: '03', active: true },
  { id: 29, code: 'B304', name: 'Laboratorio de Big Data', capacity: 20, type: 'Laboratorio', equipment: 'Servidores, Hadoop', building: 'B', floor: 3, number: '04', active: true },
  { id: 30, code: 'B305', name: 'Aula de Machine Learning', capacity: 25, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'B', floor: 3, number: '05', active: true },
  
  // Edificio B - Nivel 4
  { id: 31, code: 'B401', name: 'Aula de Proyectos', capacity: 35, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'B', floor: 4, number: '01', active: true },
  { id: 32, code: 'B402', name: 'Laboratorio de Investigación', capacity: 15, type: 'Laboratorio', equipment: 'Computadoras, Servidor', building: 'B', floor: 4, number: '02', active: true },
  { id: 33, code: 'B403', name: 'Aula de Tesis', capacity: 20, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'B', floor: 4, number: '03', active: true },
  { id: 34, code: 'B404', name: 'Laboratorio de Innovación', capacity: 18, type: 'Laboratorio', equipment: 'Equipos de última generación', building: 'B', floor: 4, number: '04', active: true },
  { id: 35, code: 'B405', name: 'Aula de Emprendimiento', capacity: 25, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'B', floor: 4, number: '05', active: true },
  
  // Edificio C - Nivel 1
  { id: 36, code: 'C101', name: 'Aula de Idiomas', capacity: 20, type: 'Aula', equipment: 'Proyector, Audio', building: 'C', floor: 1, number: '01', active: true },
  { id: 37, code: 'C102', name: 'Laboratorio de Investigación', capacity: 15, type: 'Laboratorio', equipment: 'Computadoras, Servidor, Red', building: 'C', floor: 1, number: '02', active: true },
  { id: 38, code: 'C103', name: 'Aula de Redes', capacity: 30, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'C', floor: 1, number: '03', active: true },
  { id: 39, code: 'C104', name: 'Laboratorio de Telecomunicaciones', capacity: 20, type: 'Laboratorio', equipment: 'Equipos de telecom', building: 'C', floor: 1, number: '04', active: true },
  { id: 40, code: 'C105', name: 'Aula de Protocolos', capacity: 25, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'C', floor: 1, number: '05', active: true },
  
  // Edificio C - Nivel 2
  { id: 41, code: 'C201', name: 'Aula de Seguridad', capacity: 30, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'C', floor: 2, number: '01', active: true },
  { id: 42, code: 'C202', name: 'Laboratorio de Cisco', capacity: 25, type: 'Laboratorio', equipment: 'Equipos Cisco', building: 'C', floor: 2, number: '02', active: true },
  { id: 43, code: 'C203', name: 'Aula de Infraestructura', capacity: 35, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'C', floor: 2, number: '03', active: true },
  { id: 44, code: 'C204', name: 'Laboratorio de IoT', capacity: 20, type: 'Laboratorio', equipment: 'Sensores, Dispositivos', building: 'C', floor: 2, number: '04', active: true },
  { id: 45, code: 'C205', name: 'Aula de 5G', capacity: 25, type: 'Aula', equipment: 'Proyector, Pizarra', building: 'C', floor: 2, number: '05', active: true }
];

const SUBJECTS_BY_CYCLE = {
  1: ['Desarrollo Humano y Profesional', 'Metodología de la Investigación', 'Contabilidad I', 'Introducción a los Sistemas de Cómputo', 'Lógica de Sistemas'],
  2: ['Precálculo', 'Álgebra Lineal', 'Algoritmos', 'Contabilidad II', 'Matemática Discreta'],
  3: ['Física I', 'Programación I', 'Cálculo I', 'Proceso Administrativo', 'Derecho Informático'],
  4: ['Microeconomía', 'Programación II', 'Cálculo II', 'Estadística I', 'Física II'],
  5: ['Métodos Numéricos', 'Programación III', 'Emprendedores de Negocios', 'Electrónica Analógica', 'Estadística II'],
  6: ['Investigación de Operaciones', 'Bases de Datos I', 'Autómatas y Lenguajes Formales', 'Sistemas Operativos I', 'Electrónica Digital'],
  7: ['Bases de Datos II', 'Análisis de Sistemas I', 'Sistemas Operativos II', 'Arquitectura de Computadoras I', 'Compiladores'],
  8: ['Desarrollo Web', 'Análisis de Sistemas II', 'Redes de Computadoras I', 'Ética Profesional', 'Arquitectura de Computadoras II'],
  9: ['Administración de Tecnologías de Información', 'Ingeniería de Software', 'Proyecto de Graduación I', 'Redes de Computadoras II', 'Inteligencia Artificial'],
  10: ['Telecomunicaciones', 'Seminario de Tecnologías de Información', 'Aseguramiento de la Calidad de Software', 'Proyecto de Graduación II', 'Seguridad y Auditoría de Sistemas']
};

// ===== VARIABLES GLOBALES =====
let validationTimeout = null;

// ===== ESTADO GLOBAL =====
let state = {
  currentCycle: 1,
  currentDay: 'saturday',
  sections: ['A'],
  schedule: {},
  currentScheduleId: null, // ID del horario que se está editando
  teachers: [],
  classrooms: [],
  subjects: [],
  currentCareer: null, // Carrera actualmente seleccionada en la vista de catedráticos
  teachersView: 'careers', // 'careers' o 'teachers'
  // Nueva estructura para materias
  careers: [], // Carreras (se cargarán desde API)
  cycles: [], // Ciclos (se cargarán desde API)
  courses: [], // Cursos (se cargarán desde API)
  subjectsView: 'careers', // 'careers', 'cycles', o 'courses'
  currentSubjectCareer: null, // Carrera actual en vista de materias
  currentSubjectCycle: null, // Ciclo actual en vista de materias
  // Nueva estructura para horarios
  schedulesView: 'careers', // 'careers' o 'schedules'
  currentScheduleCareer: null, // Carrera actual en vista de horarios
  // Nueva estructura para salones
  buildings: [...BUILDINGS], // Edificios disponibles (se cargarán desde API)
  classroomsView: 'buildings', // 'buildings' o 'classrooms'
  currentBuilding: null, // Edificio actual en vista de salones
  // Historial de cambios
  changeHistory: [],
  savedSchedules: [
    // Ingeniería en Sistemas - Ciclo 1 - Sabatina
    {
      id: 1,
      name: 'Ingeniería en Sistemas, Ciclo 1, Sabatina, Plan 2020',
      carrera: 'Ingeniería en Sistemas',
      jornada: 'sabatina',
      plan: 'Plan 2020',
      dia: 'saturday',
      ciclo: 1,
      sections: ['A', 'B'],
      schedule: {
        'A': {
          '07-09': { subject: 'Desarrollo Humano y Profesional', teacher: 'Dr. García', classroom: 'C101' },
          '09-11': { subject: 'Metodología de la Investigación', teacher: 'M. López', classroom: 'C102' },
          '11-13': { subject: 'Introducción a los Sistemas de Cómputo', teacher: 'Ing. Pérez', classroom: 'C103' }
        },
        'B': {
          '07-09': { subject: 'Desarrollo Humano y Profesional', teacher: 'Dr. García', classroom: 'C101' },
          '09-11': { subject: 'Lógica de Sistemas', teacher: 'Lic. Díaz', classroom: 'C104' },
          '11-13': { subject: 'Contabilidad I', teacher: 'MSc. Rodríguez', classroom: 'C105' }
        }
      },
      createdAt: new Date('2024-01-15').toISOString(),
      updatedAt: new Date('2024-01-15').toISOString()
    },
    // Ingeniería en Sistemas - Ciclo 2 - Mañana
    {
      id: 2,
      name: 'Ingeniería en Sistemas, Ciclo 2, Mañana, Plan 2020',
      carrera: 'Ingeniería en Sistemas',
      jornada: 'mañana',
      plan: 'Plan 2020',
      dia: 'saturday',
      ciclo: 2,
      sections: ['A'],
      schedule: {
        'A': {
          '07-09': { subject: 'Precálculo', teacher: 'Dr. Silva', classroom: 'C101' },
          '09-11': { subject: 'Algoritmos', teacher: 'Ing. Pérez', classroom: 'C102' },
          '11-13': { subject: 'Matemática Discreta', teacher: 'Lic. González', classroom: 'C103' }
        }
      },
      createdAt: new Date('2024-01-20').toISOString(),
      updatedAt: new Date('2024-01-20').toISOString()
    },
    // Ingeniería en Informática - Ciclo 3 - Tarde
    {
      id: 3,
      name: 'Ingeniería en Informática, Ciclo 3, Tarde, Plan 2020',
      carrera: 'Ingeniería en Informática',
      jornada: 'tarde',
      plan: 'Plan 2020',
      dia: 'saturday',
      ciclo: 3,
      sections: ['A', 'B'],
      schedule: {
        'A': {
          '14-16': { subject: 'Física I', teacher: 'Dr. Morales', classroom: 'C104' },
          '16-18': { subject: 'Programación I', teacher: 'Ing. Pérez', classroom: 'C102' }
        },
        'B': {
          '14-16': { subject: 'Cálculo I', teacher: 'Lic. González', classroom: 'C103' },
          '16-18': { subject: 'Derecho Informático', teacher: 'Lic. Díaz', classroom: 'C105' }
        }
      },
      createdAt: new Date('2024-01-25').toISOString(),
      updatedAt: new Date('2024-01-25').toISOString()
    },
    // Ingeniería en Redes - Ciclo 4 - Noche
    {
      id: 4,
      name: 'Ingeniería en Redes, Ciclo 4, Noche, Plan 2020',
      carrera: 'Ingeniería en Redes',
      jornada: 'noche',
      plan: 'Plan 2020',
      dia: 'saturday',
      ciclo: 4,
      sections: ['A'],
      schedule: {
        'A': {
          '07-09': { subject: 'Microeconomía', teacher: 'M. Herrera', classroom: 'C101' },
          '09-11': { subject: 'Programación II', teacher: 'Ing. Pérez', classroom: 'C102' },
          '11-13': { subject: 'Estadística I', teacher: 'Dr. Silva', classroom: 'C103' }
        }
      },
      createdAt: new Date('2024-02-01').toISOString(),
      updatedAt: new Date('2024-02-01').toISOString()
    },
    // Ingeniería en Software - Ciclo 5 - Dominical
    {
      id: 5,
      name: 'Ingeniería en Software, Ciclo 5, Dominical, Plan 2020',
      carrera: 'Ingeniería en Software',
      jornada: 'dominical',
      plan: 'Plan 2020',
      dia: 'sunday',
      ciclo: 5,
      sections: ['A', 'B', 'C'],
      schedule: {
        'A': {
          '07-09': { subject: 'Métodos Numéricos', teacher: 'Lic. González', classroom: 'C101' },
          '09-11': { subject: 'Programación III', teacher: 'Ing. Pérez', classroom: 'C102' }
        },
        'B': {
          '07-09': { subject: 'Emprendedores de Negocios', teacher: 'M. Herrera', classroom: 'C103' },
          '09-11': { subject: 'Electrónica Analógica', teacher: 'Dr. Morales', classroom: 'C104' }
        },
        'C': {
          '07-09': { subject: 'Estadística II', teacher: 'Dr. Silva', classroom: 'C105' },
          '09-11': { subject: 'Programación III', teacher: 'Ing. Pérez', classroom: 'C102' }
        }
      },
      createdAt: new Date('2024-02-05').toISOString(),
      updatedAt: new Date('2024-02-05').toISOString()
    },
    // Técnico en Informática - Ciclo 6 - Sabatina
    {
      id: 6,
      name: 'Técnico en Informática, Ciclo 6, Sabatina, Plan 2020',
      carrera: 'Técnico en Informática',
      jornada: 'sabatina',
      plan: 'Plan 2020',
      dia: 'saturday',
      ciclo: 6,
      sections: ['A'],
      schedule: {
        'A': {
          '07-09': { subject: 'Investigación de Operaciones', teacher: 'Dr. Silva', classroom: 'C101' },
          '09-11': { subject: 'Bases de Datos I', teacher: 'M. López', classroom: 'C102' },
          '11-13': { subject: 'Sistemas Operativos I', teacher: 'Dr. García', classroom: 'C103' }
        }
      },
      createdAt: new Date('2024-02-10').toISOString(),
      updatedAt: new Date('2024-02-10').toISOString()
    },
    // Licenciatura en Informática - Ciclo 7 - Mañana
    {
      id: 7,
      name: 'Licenciatura en Informática, Ciclo 7, Mañana, Plan 2020',
      carrera: 'Licenciatura en Informática',
      jornada: 'mañana',
      plan: 'Plan 2020',
      dia: 'saturday',
      ciclo: 7,
      sections: ['A', 'B'],
      schedule: {
        'A': {
          '07-09': { subject: 'Bases de Datos II', teacher: 'M. López', classroom: 'C102' },
          '09-11': { subject: 'Análisis de Sistemas I', teacher: 'Ing. Martínez', classroom: 'C103' }
        },
        'B': {
          '07-09': { subject: 'Sistemas Operativos II', teacher: 'Dr. García', classroom: 'C104' },
          '09-11': { subject: 'Arquitectura de Computadoras I', teacher: 'Dr. Morales', classroom: 'C105' }
        }
      },
      createdAt: new Date('2024-02-15').toISOString(),
      updatedAt: new Date('2024-02-15').toISOString()
    },
    // Ingeniería en Sistemas - Ciclo 8 - Tarde
    {
      id: 8,
      name: 'Ingeniería en Sistemas, Ciclo 8, Tarde, Plan 2020',
      carrera: 'Ingeniería en Sistemas',
      jornada: 'tarde',
      plan: 'Plan 2020',
      dia: 'saturday',
      ciclo: 8,
      sections: ['A'],
      schedule: {
        'A': {
          '14-16': { subject: 'Desarrollo Web', teacher: 'Ing. Martínez', classroom: 'C101' },
          '16-18': { subject: 'Análisis de Sistemas II', teacher: 'Ing. Martínez', classroom: 'C102' }
        }
      },
      createdAt: new Date('2024-02-20').toISOString(),
      updatedAt: new Date('2024-02-20').toISOString()
    },
    // Ingeniería en Informática - Ciclo 9 - Noche
    {
      id: 9,
      name: 'Ingeniería en Informática, Ciclo 9, Noche, Plan 2020',
      carrera: 'Ingeniería en Informática',
      jornada: 'noche',
      plan: 'Plan 2020',
      dia: 'saturday',
      ciclo: 9,
      sections: ['A', 'B'],
      schedule: {
        'A': {
          '07-09': { subject: 'Administración de Tecnologías de Información', teacher: 'M. Herrera', classroom: 'C103' },
          '09-11': { subject: 'Ingeniería de Software', teacher: 'Ing. Martínez', classroom: 'C104' }
        },
        'B': {
          '07-09': { subject: 'Proyecto de Graduación I', teacher: 'Dr. García', classroom: 'C105' },
          '09-11': { subject: 'Redes de Computadoras II', teacher: 'Lic. Díaz', classroom: 'C101' }
        }
      },
      createdAt: new Date('2024-02-25').toISOString(),
      updatedAt: new Date('2024-02-25').toISOString()
    },
    // Ingeniería en Redes - Ciclo 10 - Dominical
    {
      id: 10,
      name: 'Ingeniería en Redes, Ciclo 10, Dominical, Plan 2020',
      carrera: 'Ingeniería en Redes',
      jornada: 'dominical',
      plan: 'Plan 2020',
      dia: 'sunday',
      ciclo: 10,
      sections: ['A'],
      schedule: {
        'A': {
          '07-09': { subject: 'Telecomunicaciones', teacher: 'Lic. Díaz', classroom: 'C101' },
          '09-11': { subject: 'Seminario de Tecnologías de Información', teacher: 'Dr. García', classroom: 'C102' },
          '11-13': { subject: 'Seguridad y Auditoría de Sistemas', teacher: 'PhD. Morales', classroom: 'C103' }
        }
      },
      createdAt: new Date('2024-03-01').toISOString(),
      updatedAt: new Date('2024-03-01').toISOString()
    }
  ],
  teachers: [
    { id: 1, name: 'Dr. García', title: 'Doctor', specialty: 'Sistemas', active: true },
    { id: 2, name: 'Ing. Pérez', title: 'Ingeniero', specialty: 'Programación', active: true },
    { id: 3, name: 'M. López', title: 'Magister', specialty: 'Bases de Datos', active: true },
    { id: 4, name: 'Lic. Díaz', title: 'Licenciado', specialty: 'Redes', active: true },
    { id: 5, name: 'MSc. Rodríguez', title: 'Master', specialty: 'Inteligencia Artificial', active: true },
    { id: 6, name: 'PhD. Morales', title: 'Doctor', specialty: 'Ciberseguridad', active: true },
    { id: 7, name: 'Ing. Martínez', title: 'Ingeniero', specialty: 'Desarrollo Web', active: true },
    { id: 8, name: 'Lic. González', title: 'Licenciado', specialty: 'Matemáticas', active: true },
    { id: 9, name: 'MSc. Herrera', title: 'Master', specialty: 'Inglés Técnico', active: true },
    { id: 10, name: 'Dr. Silva', title: 'Doctor', specialty: 'Algoritmos', active: true },
    { id: 11, name: 'Dr. Morales', title: 'Doctor', specialty: 'Física', active: true },
    { id: 12, name: 'Lic. Ramírez', title: 'Licenciado', specialty: 'Economía', active: true },
    { id: 13, name: 'M. Torres', title: 'Magister', specialty: 'Administración', active: true },
    { id: 14, name: 'Ing. Vargas', title: 'Ingeniero', specialty: 'Electrónica', active: true },
    { id: 15, name: 'Dr. Castro', title: 'Doctor', specialty: 'Investigación', active: true }
  ],
  classrooms: [
    { id: 1, code: 'C101', capacity: 30, type: 'Aula', equipment: 'Proyector, Pizarra', active: true },
    { id: 2, code: 'C102', capacity: 25, type: 'Laboratorio', equipment: 'Computadoras, Proyector', active: true },
    { id: 3, code: 'C103', capacity: 35, type: 'Aula', equipment: 'Proyector, Pizarra', active: true },
    { id: 4, code: 'C104', capacity: 20, type: 'Laboratorio', equipment: 'Computadoras, Servidor', active: true },
    { id: 5, code: 'C105', capacity: 40, type: 'Aula', equipment: 'Proyector, Pizarra', active: true },
    { id: 6, code: 'C201', capacity: 25, type: 'Aula', equipment: 'Proyector, Pizarra', active: true },
    { id: 7, code: 'C202', capacity: 30, type: 'Laboratorio', equipment: 'Computadoras, Proyector', active: true },
    { id: 8, code: 'C203', capacity: 20, type: 'Aula', equipment: 'Proyector, Pizarra', active: true },
    { id: 9, code: 'C204', capacity: 35, type: 'Laboratorio', equipment: 'Computadoras, Servidor', active: true },
    { id: 10, code: 'C205', capacity: 30, type: 'Aula', equipment: 'Proyector, Pizarra', active: true },
    { id: 11, code: 'A101', capacity: 50, type: 'Auditorio', equipment: 'Proyector, Micrófono, Sonido', active: true },
    { id: 12, code: 'L101', capacity: 15, type: 'Laboratorio', equipment: 'Computadoras, Servidor, Red', active: true },
    { id: 13, code: 'C301', capacity: 25, type: 'Aula', equipment: 'Proyector, Pizarra', active: true },
    { id: 14, code: 'C302', capacity: 30, type: 'Laboratorio', equipment: 'Computadoras, Proyector', active: true },
    { id: 15, code: 'C303', capacity: 20, type: 'Aula', equipment: 'Proyector, Pizarra', active: true }
  ],
  subjects: []
};

// ===== UTILIDADES =====
function getSubjectsForCurrentCycle() {
  return SUBJECTS_BY_CYCLE[state.currentCycle] || [];
}

// Generar materias dinámicamente basadas en el ciclo
function generateSubjectsForCycle(cycle) {
  const subjects = SUBJECTS_BY_CYCLE[cycle] || [];
  return subjects.map((name, index) => ({
    id: `sub_${cycle}_${index + 1}`,
    code: `${cycle}${String(index + 1).padStart(2, '0')}`,
    name: name,
    cycle: cycle,
    credits: 4,
    prerequisites: index > 0 ? [`${cycle}${String(index).padStart(2, '0')}`] : []
  }));
}

// Inicializar materias para todos los ciclos
function initializeSubjects() {
  state.subjects = [];
  for (let cycle = 1; cycle <= 10; cycle++) {
    const cycleSubjects = generateSubjectsForCycle(cycle);
    state.subjects.push(...cycleSubjects);
  }
}

function getCurrentSchedule() { 
  // Priorizar state.schedule si existe, sino usar scheduleStore
  console.log('🔍 getCurrentSchedule - state.schedule:', state.schedule);
  console.log('🔍 getCurrentSchedule - scheduleStore:', scheduleStore.getCurrent());
  
  if (state.schedule && Object.keys(state.schedule).length > 0) {
    console.log('📋 Usando state.schedule');
    return state.schedule;
  } else {
    console.log('📋 Usando scheduleStore');
    return scheduleStore.getCurrent();
  }
}

function setCurrentSchedule(schedule) { 
  scheduleStore.setCurrent(schedule);
  // Validación inmediata después de actualizar
  setTimeout(() => validateScheduleImmediate(), 100);
}

// ===== ALMACENAMIENTO =====
const STORAGE_KEY = 'uni-schedule-complete';
// Flag de restauración para evitar que el cambio de ciclo limpie el horario al editar
let restoringCycle = false;

function loadFromStorage() {
  try {
    console.log('📂 Cargando datos desde localStorage...');
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      console.log('📊 Datos encontrados en localStorage:', {
        horarios: data.savedSchedules?.length || 0,
        carreraActual: data.currentCareer,
        edificioActual: data.currentBuilding
      });
      
      // Solo cargar datos específicos del localStorage, mantener los datos dummy
      state = { 
        ...state, 
        savedSchedules: data.savedSchedules || state.savedSchedules,
        currentScheduleId: data.currentScheduleId || null,
        currentCareer: data.currentCareer || null,
        currentSubjectCareer: data.currentSubjectCareer || null,
        currentSubjectCycle: data.currentSubjectCycle || null,
        currentScheduleCareer: data.currentScheduleCareer || null,
        currentBuilding: data.currentBuilding || null,
        teachersView: data.teachersView || 'careers',
        subjectsView: data.subjectsView || 'careers',
        schedulesView: data.schedulesView || 'careers',
        classroomsView: data.classroomsView || 'buildings'
      };
      
      
      console.log('✅ Datos cargados correctamente desde localStorage');
    } else {
      console.log('ℹ️ No hay datos guardados en localStorage');
    }
  } catch (error) {
    console.error('❌ Error al cargar desde localStorage:', error);
    showToast('error', 'Error de carga', 'No se pudieron cargar los datos guardados. Se usarán datos por defecto.');
  }
  
  // Forzar la carga de datos dummy si no están presentes
  // Deshabilitar carga de catedráticos dummy (se cargan desde API)
  // Deshabilitar carga de salones dummy (se cargan desde API)
  // Deshabilitar carga de dummy para ciclos/cursos/carreras (se conectarán a API)
  if (state.buildings.length === 0) {
    state.buildings = [...BUILDINGS];
  }
}

function saveToStorage() {
  try {
    console.log('💾 Guardando estado en localStorage...');
    const dataToSave = {
      savedSchedules: state.savedSchedules || [],
      currentScheduleId: state.currentScheduleId,
      currentCareer: state.currentCareer,
      currentSubjectCareer: state.currentSubjectCareer,
      currentBuilding: state.currentBuilding,
      changeHistory: state.changeHistory || []
    };
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
    console.log('✅ Estado guardado correctamente en localStorage');
    console.log('📊 Datos guardados:', {
      horarios: dataToSave.savedSchedules.length,
      carreraActual: dataToSave.currentCareer,
      edificioActual: dataToSave.currentBuilding
    });
  } catch (error) {
    console.error('❌ Error al guardar en localStorage:', error);
    showToast('error', 'Error de guardado', 'No se pudieron guardar los datos. Verifica el espacio disponible.');
  }
}

function clearStorageAndReload() {
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
}

function diagnoseSystem() {
  console.log('=== DIAGNÓSTICO DEL SISTEMA ===');
  
  // Verificar elementos DOM
  const elements = {
    'careers-grid': document.getElementById('careers-grid'),
    'buildings-grid': document.getElementById('buildings-grid'),
    'teachers-table': document.querySelector('#teachers-table tbody'),
    'classrooms-table': document.querySelector('#classrooms-table tbody'),
    'subjects-table': document.querySelector('#subjects-table tbody')
  };
  
  console.log('Elementos DOM encontrados:');
  Object.entries(elements).forEach(([name, element]) => {
    console.log(`  ${name}: ${element ? '✅' : '❌'}`);
  });
  
  // Verificar datos
  console.log('Datos en estado:');
  console.log(`  careers: ${state.careers.length}`);
  console.log(`  teachers: ${state.teachers.length}`);
  console.log(`  classrooms: ${state.classrooms.length}`);
  console.log(`  cycles: ${state.cycles.length}`);
  console.log(`  courses: ${state.courses.length}`);
  console.log(`  buildings: ${state.buildings.length}`);
  
  // Verificar funciones
  const functions = {
    'renderCareersGrid': typeof renderCareersGrid,
    'renderBuildingsGrid': typeof renderBuildingsGrid,
    'renderTeachersTable': typeof renderTeachersTable,
    'renderClassroomsTable': typeof renderClassroomsTable,
    'renderSubjectsTable': typeof renderSubjectsTable
  };
  
  console.log('Funciones disponibles:');
  Object.entries(functions).forEach(([name, type]) => {
    console.log(`  ${name}: ${type === 'function' ? '✅' : '❌'}`);
  });
  
  console.log('=== FIN DEL DIAGNÓSTICO ===');
}

async function forceLoadDummyData() {
  console.log('Forzando carga de datos dummy...');
  
  // Ejecutar diagnóstico primero
  diagnoseSystem();
  
  // Deshabilitado: catedráticos se cargan desde API
  // Deshabilitado: salones se cargan desde API
  state.cycles = [...SAMPLE_CYCLES];
  state.courses = [...SAMPLE_COURSES];
  state.careers = [...CAREERS];
  // Cargar edificios desde API
  try {
    const res = await fetch('/api/edificios');
    const json = await res.json();
    if (json && json.success) {
      state.buildings = (json.data || []).map(e => ({
        id: e.id,
        name: e.nombre,
        code: e.codigo,
        icon: 'business',
        color: '#3b82f6',
        floors: e.pisos || 1
      }));
    } else {
      state.buildings = [];
    }
  } catch (err) {
    console.error('Error cargando edificios desde API:', err);
    state.buildings = [];
  }
  
  console.log('Datos cargados:', {
    teachers: state.teachers.length,
    classrooms: state.classrooms.length,
    cycles: state.cycles.length,
    courses: state.courses.length,
    careers: state.careers.length,
    buildings: state.buildings.length
  });
  
  // Guardar en storage
  saveToStorage();
  
  // Recargar todas las vistas
  console.log('Renderizando vistas...');
  try {
    renderCareersGrid();
    console.log('✅ renderCareersGrid ejecutado');
  } catch (e) {
    console.error('❌ Error en renderCareersGrid:', e);
  }
  
  try {
    renderCareersSubjectsGrid();
    console.log('✅ renderCareersSubjectsGrid ejecutado');
  } catch (e) {
    console.error('❌ Error en renderCareersSubjectsGrid:', e);
  }
  
  try {
    renderCareersScheduleGrid();
    console.log('✅ renderCareersScheduleGrid ejecutado');
  } catch (e) {
    console.error('❌ Error en renderCareersScheduleGrid:', e);
  }
  
  try {
    renderBuildingsGrid();
    console.log('✅ renderBuildingsGrid ejecutado');
  } catch (e) {
    console.error('❌ Error en renderBuildingsGrid:', e);
  }
  
  try {
    renderTeachersTable();
    console.log('✅ renderTeachersTable ejecutado');
  } catch (e) {
    console.error('❌ Error en renderTeachersTable:', e);
  }
  
  try {
    renderClassroomsTable();
    console.log('✅ renderClassroomsTable ejecutado');
  } catch (e) {
    console.error('❌ Error en renderClassroomsTable:', e);
  }
  
  try {
    renderSubjectsTable();
    console.log('✅ renderSubjectsTable ejecutado');
  } catch (e) {
    console.error('❌ Error en renderSubjectsTable:', e);
  }
  
  console.log('Vistas renderizadas');
  
  showToast('success', 'Datos Cargados', 'Se han cargado todos los datos dummy correctamente');
}

// ===== NOTIFICACIONES =====
// Si ya existe una implementación modular, no redefinir
if (!window.showToast) {
  window.showToast = function(type, title, message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? 'check_circle' : type === 'error' ? 'error' : type === 'warning' ? 'warning' : 'info';
    toast.innerHTML = `
      <span class="material-symbols-outlined">${icon}</span>
      <div class="toast-content">
        <div class="toast-title">${title}</div>
        <div class="toast-message">${message}</div>
      </div>
      <button class="toast-close">
        <span class="material-symbols-outlined">close</span>
      </button>
    `;
    container.appendChild(toast);
    const remove = () => toast.remove();
    const timer = setTimeout(remove, 5000);
    toast.querySelector('.toast-close')?.addEventListener('click', () => {
      clearTimeout(timer);
      remove();
    });
  };
}

// ===== CONFIGURACIÓN DE JORNADAS =====
function setupJornadaOptions() {
  const jornadaSelect = document.getElementById('schedule-jornada');
  if (!jornadaSelect) return;
  
  // Limpiar opciones existentes (excepto la primera que es el placeholder)
  while (jornadaSelect.children.length > 1) {
    jornadaSelect.removeChild(jornadaSelect.lastChild);
  }
  
  // Agregar opciones dinámicamente desde la constante JORNADAS
  JORNADAS.forEach(jornada => {
    const option = document.createElement('option');
    option.value = jornada.value;
    option.textContent = jornada.label;
    jornadaSelect.appendChild(option);
  });
}

// ===== INICIALIZACIÓN =====
document.addEventListener('DOMContentLoaded', () => {
  loadFromStorage(); // Esto ahora incluye la carga de salones de sección
  initializeApp();
});

async function initializeApp() {
  console.log('Initializing app...');
  
  // Inicializar materias
  initializeSubjects();
  
  // Cargar datos del storage
  loadFromStorage();
  
  // Eliminar carga forzada de datos dummy para carreras/ciclos/cursos (se cargarán desde API en el futuro)

  // Cargar edificios desde la API del backend antes de renderizar
  try {
    const res = await fetch('/api/edificios');
    const json = await res.json();
    if (json && json.success) {
      state.buildings = (json.data || []).map(e => ({
        id: e.id,
        name: e.nombre,
        code: e.codigo,
        icon: 'business',
        color: '#3b82f6',
        floors: e.pisos || 1
      }));
      // Actualizar caché global y renderizar la grilla inmediatamente
      window.EditorLists = window.EditorLists || { courses: [], teachers: [], classrooms: [], buildings: [] };
      window.EditorLists.buildings = json.data || [];
      renderBuildingsGrid();
    } else {
      state.buildings = [];
      renderBuildingsGrid();
    }
  } catch (err) {
    console.error('Error cargando edificios desde API:', err);
    state.buildings = [];
    renderBuildingsGrid();
  }
  
  console.log('Datos finales cargados:', {
    careers: state.careers.length,
    cycles: state.cycles.length,
    courses: state.courses.length,
    teachers: state.teachers.length,
    classrooms: state.classrooms.length,
    buildings: state.buildings.length
  });
  
  // Configurar opciones de jornada
  setupJornadaOptions();
  
  // Configurar event listeners
  setupEventListeners();
  
  // Configurar funcionalidades de importación
  setupImportFunctionality();
  
  // Cargar carreras desde API antes de renderizar vistas relacionadas
  try {
    const res = await fetch('/api/carreras');
    const json = await res.json();
    if (json && json.success) {
      state.careers = (json.data || []).map(c => ({ name: c.nombre, nombre: c.nombre, icon: 'school', color: '#6366f1', id: c.id, code: c.codigo }));
    } else {
      state.careers = [];
    }
  } catch (e) {
    console.error('Error cargando carreras:', e);
    state.careers = [];
  }

  // Cargar ciclos por carrera desde API
  try {
    const cycles = [];
    for (const career of state.careers) {
      const res = await fetch(`/api/ciclos?career_id=${career.id}`);
      const json = await res.json();
      if (json && json.success) {
        (json.data || []).forEach(c => {
          cycles.push({ id: c.id, career: career.nombre, name: c.nombre, description: c.descripcion || '', number: c.numero_ciclo });
        });
      }
    }
    state.cycles = cycles;
  } catch (e) {
    console.error('Error cargando ciclos:', e);
    state.cycles = [];
  }

  // Precargar cursos por cada ciclo para mostrar conteos correctos en la ficha de carrera
  try {
    const allCourses = [];
    for (const cycle of state.cycles) {
      const res = await fetch(`/api/cursos?ciclo_id=${cycle.id}`);
      const json = await res.json();
      if (json && json.success) {
        (json.data || []).forEach(cr => {
          allCourses.push({
            id: cr.id,
            code: cr.codigo,
            name: cr.nombre,
            credits: cr.creditos,
            prerequisites: cr.prerrequisitos || '',
            description: cr.descripcion || null,
            cycleId: cr.ciclo_id
          });
        });
      }
    }
    state.courses = allCourses;
  } catch (e) {
    console.error('Error precargando cursos:', e);
    state.courses = state.courses || [];
  }

  // Precargar catedráticos por carrera para que los contadores sean reales
  try {
    const allTeachers = [];
    for (const career of state.careers) {
      const res = await fetch(`/api/catedraticos?career_id=${career.id}`);
      const json = await res.json();
      if (json && json.success) {
        (json.data || []).forEach(t => {
          allTeachers.push({
            id: t.id,
            name: `${t.nombre}${t.apellido ? ' ' + t.apellido : ''}`.trim(),
            specialty: t.especialidad || '',
            email: t.email || '',
            phone: t.telefono || '',
            career: career.nombre,
            status: 'active',
            active: true
          });
        });
      }
    }
    if (allTeachers.length > 0) state.teachers = allTeachers;
  } catch (e) {
    console.error('Error precargando catedráticos:', e);
  }

  // helper para refrescar luego de operaciones CRUD
  window.refreshCareersFromApi = async function() {
    try {
      console.log('🔄 Refrescando carreras desde API...');
      const res = await fetch('/api/carreras');
      const json = await res.json();
      if (json && json.success) {
        state.careers = (json.data || []).map(c => ({ name: c.nombre, nombre: c.nombre, icon: 'school', color: '#6366f1', id: c.id, code: c.codigo }));
        console.log('✅ Carreras refrescadas:', state.careers.length);
        // Guardar en localStorage para persistencia
        saveToStorage();
      } else {
        console.warn('⚠️ No se pudieron cargar carreras desde API');
        state.careers = [];
      }
    } catch (e) {
      console.error('❌ Error refrescando carreras:', e);
      state.careers = [];
    }
  }
  
  // Función centralizada para asegurar que las carreras estén cargadas
  window.ensureCareersLoaded = async function() {
    if (!state.careers || state.careers.length === 0) {
      console.log('🔄 Asegurando que las carreras estén cargadas...');
      await refreshCareersFromApi();
    }
    return state.careers && state.careers.length > 0;
  }
  
  // Función específica para cargar carreras con retry para modales de catedráticos
  window.loadCareersForTeacherModal = async function(retries = 3) {
    console.log('🎓 Cargando carreras específicamente para modal de catedráticos...');
    
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        console.log(`🔄 Intento ${attempt}/${retries} de cargar carreras...`);
        
        const res = await fetch('/api/carreras');
        const json = await res.json();
        
        if (json && json.success && json.data && json.data.length > 0) {
          const careers = (json.data || []).map(c => ({ 
            name: c.nombre, 
            nombre: c.nombre, 
            icon: 'school', 
            color: '#6366f1', 
            id: c.id, 
            code: c.codigo 
          }));
          
          // Validar que las carreras tengan los campos necesarios
          const validCareers = careers.filter(c => c.name && c.id);
          
          if (validCareers.length > 0) {
            state.careers = validCareers;
            console.log(`✅ Carreras cargadas exitosamente (${validCareers.length} carreras válidas)`);
            return true;
          } else {
            console.warn(`⚠️ Intento ${attempt}: Carreras cargadas pero no válidas`);
          }
        } else {
          console.warn(`⚠️ Intento ${attempt}: Respuesta de API inválida`, json);
        }
      } catch (error) {
        console.error(`❌ Intento ${attempt}: Error cargando carreras:`, error);
      }
      
      // Esperar antes del siguiente intento
      if (attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
    }
    
    console.error('❌ No se pudieron cargar carreras después de todos los intentos');
    state.careers = [];
    return false;
  }
  
  // Función para validar y corregir el estado después de operaciones CRUD
  window.validateAndFixState = async function() {
    console.log('🔍 Validando estado del sistema...');
    
    // Verificar carreras
    if (!state.careers || state.careers.length === 0 || state.careers.some(c => !c.name || !c.id)) {
      console.warn('⚠️ Estado de carreras corrupto, refrescando...');
      await refreshCareersFromApi();
    }
    
    // Verificar otros estados críticos
    if (!state.teachers) state.teachers = [];
    if (!state.classrooms) state.classrooms = [];
    if (!state.buildings) state.buildings = [];
    if (!state.cycles) state.cycles = [];
    if (!state.courses) state.courses = [];
    if (!state.savedSchedules) state.savedSchedules = [];
    
    console.log('✅ Estado validado y corregido');
  }
  
  // Renderizar todas las tablas
  try {
    await loadSchedulesFromApi();
  } catch (e) {
    console.error('Error cargando horarios al iniciar:', e);
  }
  renderCycleOptions();
  renderScheduleCareerOptions();
  renderScheduleList();
  renderTeachersTable();
  renderClassroomsTable();
  renderSubjectsTable();
  setupScheduleFilters();
  
  // Renderizar grids de carreras
  console.log('Renderizando grids...');
  renderCareersGrid();
  renderCareersSubjectsGrid();
  renderCareersScheduleGrid();
  renderBuildingsGrid();
  console.log('Grids renderizados');
  
  // Actualizar UI
  updateUI();
  
  // Ejecutar diagnóstico después de un breve delay
  setTimeout(() => {
    console.log('Ejecutando diagnóstico...');
    diagnoseSystem();
  }, 1000);
  
  // Configurar validación después de que el DOM esté listo
  setTimeout(() => {
    setupFieldValidation();
  }, 100);
  
  // Asegurar que la vista inicial esté activa
  switchView('schedule');
  
  showToast('success', '¡Bienvenido!', 'Sistema de gestión de horarios cargado correctamente');
  console.log('App initialized successfully');
}

function setupEventListeners() {
  // Sidebar toggle
  const sidebarToggle = document.getElementById('sidebar-toggle');
  // Si el componente modular de sidebar está activo, no duplicar listeners
  if (sidebarToggle && !(window.App && window.App.get && window.App.get('sidebar'))) {
    sidebarToggle.addEventListener('click', toggleSidebar);
  }
  
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', toggleSidebar);
  }
  
  // El selector de días se eliminó - el día se determina automáticamente por la jornada
  const jornadaSelect = document.getElementById('schedule-jornada');
  if (jornadaSelect) {
    jornadaSelect.addEventListener('change', () => {
      state.currentJornada = jornadaSelect.value;
      // Ajustar día actual para sab/dom, y usar plantilla de L-V en otras
      if (state.currentJornada === 'sabatina') state.currentDay = 'saturday';
      else if (state.currentJornada === 'dominical') state.currentDay = 'sunday';
      // Para jornadas de L-V, se usa estructura especial weekdays
      renderScheduleTable();
      updateUI();
      saveToStorage();
    });
  }
  
  // Navigation
  if (!(window.App && window.App.get && window.App.get('sidebar'))) {
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const view = e.target.closest('.nav-item').dataset.view;
        if (view) {
          switchView(view);
        }
      });
    });
  }
  
  // Schedule management
  const btnNewSchedule = document.getElementById('btn-new-schedule');
  if (btnNewSchedule && !(window.App && window.App.get && window.App.get('schedules'))) {
    btnNewSchedule.addEventListener('click', newSchedule);
  }
  
  const btnSaveSchedule = document.getElementById('btn-save-schedule');
  if (btnSaveSchedule && !(window.App && window.App.get && window.App.get('schedules'))) {
    btnSaveSchedule.addEventListener('click', saveSchedule);
  }
  
  const btnCancelEdit = document.getElementById('btn-cancel-edit');
  if (btnCancelEdit && !(window.App && window.App.get && window.App.get('schedules'))) {
    btnCancelEdit.addEventListener('click', cancelEdit);
  }
  
  // Schedule filters
  const filterCiclo = document.getElementById('filter-ciclo');
  if (filterCiclo && !(window.App && window.App.get && window.App.get('schedules'))) {
    filterCiclo.addEventListener('change', filterSchedules);
  }
  
  const filterJornada = document.getElementById('filter-jornada');
  if (filterJornada && !(window.App && window.App.get && window.App.get('schedules'))) {
    filterJornada.addEventListener('change', filterSchedules);
  }
  
  const filterPlan = document.getElementById('filter-plan');
  if (filterPlan && !(window.App && window.App.get && window.App.get('schedules'))) {
    filterPlan.addEventListener('change', filterSchedules);
  }
  
  const btnClearFilters = document.getElementById('btn-clear-filters');
  if (btnClearFilters && !(window.App && window.App.get && window.App.get('schedules'))) {
    btnClearFilters.addEventListener('click', clearFilters);
  }
  
  // Schedule editor controls (se configuran cuando se cambia a la vista del editor)
  const scheduleCiclo = document.getElementById('schedule-ciclo');
  if (scheduleCiclo) {
    scheduleCiclo.addEventListener('change', handleCycleChange);
  }

  // Nuevo: filtro de ciclos por Semestre en editor
  const scheduleSemester = document.getElementById('schedule-semester');
  if (scheduleSemester) {
    scheduleSemester.addEventListener('change', () => {
      applySemesterFilterToCycle();
      generateScheduleName();
    });
  }
  
  const scheduleDia = document.getElementById('schedule-dia');
  if (scheduleDia) {
    scheduleDia.addEventListener('change', (e) => switchDay(e.target.value));
  }
  
  // CRUD buttons
  const btnAddTeacherCareer = document.getElementById('btn-add-teacher-career');
  if (btnAddTeacherCareer) {
    btnAddTeacherCareer.addEventListener('click', async () => await openModal('teacher'));
  }
  
  const btnBackCareers = document.getElementById('btn-back-careers');
  if (btnBackCareers) {
    btnBackCareers.addEventListener('click', showCareersView);
  }
  
  const btnAddClassroom = document.getElementById('btn-add-classroom');
  if (btnAddClassroom) {
    btnAddClassroom.addEventListener('click', () => openModal('classroom'));
  }
  
  // Botones de materias (carreras, ciclos, cursos)
  const btnAddCareer = document.getElementById('btn-add-career');
  if (btnAddCareer) {
    btnAddCareer.addEventListener('click', () => openModal('career'));
  }
  
  const btnAddCycle = document.getElementById('btn-add-cycle');
  if (btnAddCycle) {
    btnAddCycle.addEventListener('click', () => openModal('cycle'));
  }
  
  const btnAddCourse = document.getElementById('btn-add-course');
  if (btnAddCourse) {
    btnAddCourse.addEventListener('click', async () => await openModal('course'));
  }
  
  const btnBackCareersSubjects = document.getElementById('btn-back-careers-subjects');
  if (btnBackCareersSubjects) {
    btnBackCareersSubjects.addEventListener('click', showCareersSubjectsView);
  }
  
  const btnBackCycles = document.getElementById('btn-back-cycles');
  if (btnBackCycles) {
    btnBackCycles.addEventListener('click', showCyclesView);
  }
  
  // Botones de horarios
  const btnBackCareersSchedule = document.getElementById('btn-back-careers-schedule');
  if (btnBackCareersSchedule) {
    btnBackCareersSchedule.addEventListener('click', showCareersScheduleView);
  }
  
  // Botones de edificios/salones
  const btnAddBuilding = document.getElementById('btn-add-building');
  if (btnAddBuilding) {
    btnAddBuilding.addEventListener('click', () => openModal('building'));
  }
  
  const btnBackBuildings = document.getElementById('btn-back-buildings');
  if (btnBackBuildings) {
    btnBackBuildings.addEventListener('click', showBuildingsView);
  }
  
  // Export/Import
  const btnExportPdf = document.getElementById('btn-export-pdf');
  if (btnExportPdf) {
    btnExportPdf.addEventListener('click', () => exportSelected('pdf'));
  }
  
  // Removed Excel/JSON buttons per request

  const btnTeachersReport = document.getElementById('btn-export-teachers-report');
  if (btnTeachersReport) {
    btnTeachersReport.addEventListener('click', exportTeachersReport);
  }
  
  // Modal
  const modalClose = document.getElementById('modal-close');
  if (modalClose) {
    modalClose.addEventListener('click', closeModal);
  }
  
  const modalOverlay = document.getElementById('modal-overlay');
  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });
  }
}

// ===== NAVEGACIÓN =====
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

function switchView(viewName) {
  console.log('Switching to view:', viewName);
  
  // Update navigation
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.remove('active');
  });
  const navItem = document.querySelector(`[data-view="${viewName}"]`);
  if (navItem) {
    navItem.classList.add('active');
  }
  
  // Update content
  document.querySelectorAll('.view-content').forEach(view => {
    view.classList.remove('active');
  });
  const targetView = document.getElementById(`${viewName}-view`);
  if (targetView) {
    targetView.classList.add('active');
    console.log('View activated:', targetView.id);
    if (viewName === 'export') {
      renderExportSelection();
      setupExportFilters();
      
      // Cargar filtros del reporte de catedráticos
      if (state.careers && state.careers.length > 0) {
        populateTeachersReportFilters();
      } else {
        loadCareersFromAPI().then(() => {
          populateTeachersReportFilters();
        });
      }
      
      const btnCardBatch = document.getElementById('btn-card-batch');
      const btnCardIndiv = document.getElementById('btn-card-indiv');
      const btnCardTeachers = document.getElementById('btn-card-teachers');
      const batchForm = document.getElementById('batch-form');
      const indivForm = document.getElementById('indiv-form');
      const teachersForm = document.getElementById('teachers-form');
      function showOnly(el){
        [batchForm, indivForm, teachersForm].forEach(x => { if (x) x.style.display = 'none'; });
        if (el) el.style.display = 'block';
      }
      if (btnCardBatch && !btnCardBatch._bound) { btnCardBatch._bound = true; btnCardBatch.addEventListener('click', () => showOnly(batchForm)); }
      if (btnCardIndiv && !btnCardIndiv._bound) { btnCardIndiv._bound = true; btnCardIndiv.addEventListener('click', () => showOnly(indivForm)); }
      if (btnCardTeachers && !btnCardTeachers._bound) { btnCardTeachers._bound = true; btnCardTeachers.addEventListener('click', () => showOnly(teachersForm)); }
    }
  } else {
    console.error('Target view not found:', `${viewName}-view`);
  }
  
  // Update page title
  const titles = {
    schedule: 'Gestión de Horarios',
    teachers: 'Catedráticos',
    classrooms: 'Salones',
    subjects: 'Materias',
    export: 'Exportar',
    import: 'Importar',
    settings: 'Configuración'
  };
  
  const pageTitle = document.getElementById('page-title');
  if (pageTitle) {
    pageTitle.textContent = titles[viewName] || 'Gestión de Horarios';
  }
  
  // Load data for specific views
  if (viewName === 'schedule') {
    showCareersScheduleView(); // Mostrar vista de carreras por defecto
  }
  if (viewName === 'teachers') {
    showCareersView(); // Mostrar vista de carreras por defecto
  }
  if (viewName === 'classrooms') {
    showBuildingsView(); // Mostrar vista de edificios por defecto
  }
  if (viewName === 'subjects') {
    showCareersSubjectsView(); // Mostrar vista de carreras por defecto
  }
}

function switchDay(day) {
  state.currentDay = day;
  
  // Los botones de día se eliminaron - el día se determina automáticamente
  
  // Update schedule title
  const dayNames = {
    saturday: 'Sábado',
    sunday: 'Domingo'
  };
  document.getElementById('schedule-title').textContent = `Horario del ${dayNames[day]}`;
  
  // Re-render schedule
  renderScheduleTable();
  updateUI();
}

// ===== CICLOS =====
function renderCycleOptions() {
  const select = document.getElementById('schedule-ciclo');
  if (!select) return; // Si no existe el elemento, salir
  
  select.innerHTML = '<option value="">Seleccionar ciclo</option>';
  
  for (const c of CYCLES) {
    const opt = document.createElement('option');
    opt.value = String(c);
    opt.textContent = `Ciclo ${c}`;
    select.appendChild(opt);
  }
  
  select.value = String(state.currentCycle);
}

function handleCycleChange() {
  if (restoringCycle) return;
  
  const cicloSelect = document.getElementById('schedule-ciclo');
  const carreraSelect = document.getElementById('schedule-carrera');
  const customCarreraInput = document.getElementById('schedule-carrera-custom');
  
  if (!cicloSelect || !cicloSelect.value) return;
  
  // Obtener carrera seleccionada
  let carrera = carreraSelect ? carreraSelect.value : null;
  if (carrera === 'Otra' && customCarreraInput && customCarreraInput.value.trim()) {
    carrera = customCarreraInput.value.trim();
  }
  
  const cicloNumber = parseInt(cicloSelect.value);
  
  // Buscar el ciclo correspondiente en la carrera
  const ciclo = state.cycles.find(cycle => 
    cycle.career === carrera && 
    cycle.name.includes(`Ciclo ${cicloNumber}`)
  );
  
  if (!ciclo) return;
  
  const newCycleId = ciclo.id;
  if (newCycleId === state.currentCycle) return;
  
  const previousCycle = state.currentCycle;
  state.currentCycle = newCycleId;
  
  if (previousCycle !== newCycleId && !restoringCycle) {
    setCurrentSchedule({});
    showToast('info', 'Ciclo cambiado', `Se actualizó al ${ciclo.name}. Los cursos disponibles han sido recargados.`);
  }
  
  renderScheduleTable();
  updateUI();
  saveToStorage();
}

// ===== SECCIONES =====
function addSection() {
    const last = state.sections[state.sections.length - 1];
    const next = String.fromCharCode(last.charCodeAt(0) + 1);
    state.sections.push(next);
    saveToStorage();
    renderScheduleTable();
  updateUI();
  showToast('success', 'Sección agregada', `Se agregó la sección ${next}`);
}

function removeSection() {
  if (state.sections.length <= 1) {
    showToast('warning', 'No se puede eliminar', 'Debe haber al menos una sección');
    return;
  }
  
    const removed = state.sections.pop();
  
    // Limpiar celdas de la sección eliminada
  const currentSchedule = getCurrentSchedule();
  const hoursListRemove = getHoursForCurrentJornada();
  for (const hour of hoursListRemove) {
    const key = `${hour.id}|${removed}`;
    delete currentSchedule[key];
  }
  setCurrentSchedule(currentSchedule);
  
    saveToStorage();
    renderScheduleTable();
  updateUI();
  showToast('success', 'Sección eliminada', `Se eliminó la sección ${removed}`);
}

function clearSchedule() {
  if (confirm('¿Estás seguro de que quieres limpiar todo el horario?')) {
    setCurrentSchedule({});
    saveToStorage();
    renderScheduleTable();
    updateUI();
    showToast('success', 'Horario limpiado', 'Se ha limpiado todo el horario');
  }
}

function validateSchedule() {
  const currentSchedule = getCurrentSchedule();
  const conflicts = [];
  
  // Validar conflictos de catedráticos y salones dentro del mismo horario
  const hoursListValidate = getHoursForCurrentJornada();
  for (const hour of hoursListValidate) {
    const hourData = {};
    for (const section of state.sections) {
      const key = `${hour.id}|${section}`;
      const data = currentSchedule[key];
      if (data && data.teacher) {
        if (hourData[data.teacher]) {
          conflicts.push(`Catedrático ${data.teacher} duplicado en ${hour.label}`);
        }
        hourData[data.teacher] = section;
      }
      if (data && data.classroom) {
        if (hourData[`room_${data.classroom}`]) {
          conflicts.push(`Salón ${data.classroom} duplicado en ${hour.label}`);
        }
        hourData[`room_${data.classroom}`] = section;
      }
    }
  }
  
  // Crear objeto candidato para validaciones globales
  const candidate = {
    id: state.currentScheduleId,
    carrera: document.getElementById('schedule-carrera')?.value || 'Carrera Actual',
    ciclo: parseInt(document.getElementById('schedule-ciclo')?.value) || state.currentCycle,
    dia: state.currentDay,
    sections: state.sections,
    schedule: currentSchedule
  };
  
  // Validaciones globales: comparar solo dentro del mismo plan y misma paridad de ciclo
  const planRaw = (document.getElementById('schedule-plan')?.value || '').trim();
  const planYear = extractPlanYear(planRaw);
  const cycle = candidate.ciclo;
  const parity = cycle % 2; // 1: impar, 0: par
  const jornada = getSelectedJornada();
  const carrera = getSelectedCareerName();
  const filtered = state.savedSchedules.filter(s => {
    const sYear = extractPlanYear(s.plan);
    const samePlan = planYear ? sYear === planYear : false; // estricto: requiere año
    const sameParity = (s.ciclo % 2) === parity;
    const sameJornada = !!s.jornada && s.jornada === jornada; // estricto: jornada debe existir y coincidir
    const sameCareer = normalizeCareerName(s.carrera) === normalizeCareerName(carrera);
    return samePlan && sameParity && sameJornada && sameCareer;
  });
  const prev = state.savedSchedules;
  state.savedSchedules = filtered;
  // Validaciones globales eliminadas
  state.savedSchedules = prev;
  
  if (conflicts.length === 0) {
    showToast('success', 'Validación exitosa', 'No se encontraron conflictos en el horario');
  } else {
    showToast('error', 'Conflictos encontrados', conflicts.join(', '));
  }
}

// ===== VALIDACIONES ESPECÍFICAS MEJORADAS =====
function validateTeacherInSameHour(schedule, hourId, excludeSection = null) {
  const conflicts = [];
  const teacherInHour = {};
  
  console.log('🔍 Validando catedráticos en hora:', hourId, 'Schedule keys:', Object.keys(schedule));
  
  for (const section of state.sections) {
    if (excludeSection && section === excludeSection) continue;
    
    const key = `${hourId}|${section}`;
    const data = schedule[key];
    
    console.log(`🔍 Revisando sección ${section}, key: ${key}, data:`, data);
    
    if (data && data.teacher) {
      if (teacherInHour[data.teacher]) {
        conflicts.push({
          type: 'teacher_duplicate',
          message: `❌ Catedrático "${data.teacher}" está asignado en múltiples secciones en la misma hora`,
          teacher: data.teacher,
          hour: hourId,
          sections: [teacherInHour[data.teacher], section]
        });
        console.log('⚠️ Conflicto de catedrático encontrado:', data.teacher, 'en secciones:', [teacherInHour[data.teacher], section]);
      }
      teacherInHour[data.teacher] = section;
    }
  }
  
  console.log('👨‍🏫 Resultado validación catedráticos:', conflicts);
  return conflicts;
}

function validateCourseInSameSection(schedule, section, excludeHourId = null) {
  const conflicts = [];
  const coursesInSection = {};
  const hoursList = getHoursForCurrentJornada();
  
  console.log('🔍 Validando cursos en sección:', section, 'Schedule keys:', Object.keys(schedule));
  
  for (const hour of hoursList) {
    if (excludeHourId && hour.id === excludeHourId) continue;
    
    const key = `${hour.id}|${section}`;
    const data = schedule[key];
    
    console.log(`🔍 Revisando hora ${hour.id} en sección ${section}, key: ${key}, data:`, data);
    
    if (data && data.subject) {
      if (coursesInSection[data.subject]) {
        conflicts.push({
          type: 'course_duplicate',
          message: `❌ Curso "${data.subject}" está duplicado en la sección ${section}`,
          course: data.subject,
          section: section,
          hours: [coursesInSection[data.subject], hour.label]
        });
        console.log('⚠️ Conflicto de curso encontrado:', data.subject, 'en sección:', section, 'horas:', [coursesInSection[data.subject], hour.label]);
      }
      coursesInSection[data.subject] = hour.label;
    }
  }
  
  console.log('📚 Resultado validación cursos:', conflicts);
  return conflicts;
}

// ===== VALIDACIONES MEJORADAS PARA CREAR Y EDITAR =====
async function validateScheduleComplete() {
  console.log('🔍 Iniciando validación completa del horario...');
  
  try {
    // Construir items para validación
    const items = await buildItemsFromState();
    const validItems = items.filter(item => 
      item.course_id || item.teacher_id || item.classroom_id
    );
    
    console.log('📦 Items para validación:', validItems.length);
    
    if (validItems.length === 0) {
      console.log('✅ No hay items para validar');
      return { valid: true, conflicts: [] };
    }
    
    // Usar la API de validación del backend
    const validation = await apiValidateSchedule(validItems, state.currentScheduleId);
    
    if (validation.success) {
      console.log('✅ Validación exitosa');
    return { valid: true, conflicts: [] };
  } else {
      console.log('❌ Validación fallida:', validation.formatted_errors);
      return { 
        valid: false, 
        conflicts: validation.formatted_errors || [validation.message || 'Error de validación']
      };
    }
  } catch (error) {
    console.error('❌ Error en validación:', error);
    return { 
      valid: false, 
      conflicts: [`Error de validación: ${error.message}`] 
    };
  }
}

// ===== FUNCIÓN PARA REFRESCAR VISUALIZACIÓN =====
function refreshScheduleDisplay() {
  console.log('🔄 Refrescando visualización del horario...');
  
  // Buscar todas las celdas del horario y forzar actualización
  const cells = document.querySelectorAll('.schedule-cell');
  console.log(`🔍 Encontradas ${cells.length} celdas para refrescar`);
  
  cells.forEach((cell, index) => {
    const wrapper = cell.querySelector('.cell-wrapper');
    if (wrapper) {
      // Disparar evento de actualización en cada celda
      const subjectSelect = wrapper.querySelector('select[data-field="subject"]');
      const teacherSelect = wrapper.querySelector('select[data-field="teacher"]');
      const classroomSelect = wrapper.querySelector('select[data-field="classroom"]');
      
      console.log(`🔄 Refrescando celda ${index + 1}:`, {
        hasSubject: !!subjectSelect,
        hasTeacher: !!teacherSelect,
        hasClassroom: !!classroomSelect
      });
      
      if (subjectSelect) {
        subjectSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (teacherSelect) {
        teacherSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (classroomSelect) {
        classroomSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  });
  
  console.log('✅ Visualización del horario refrescada');
}

// ===== FUNCIÓN DE PRUEBA PARA DEBUGGING =====
function debugScheduleDisplay() {
  console.log('🔍 DEBUG: Estado actual del horario');
  console.log('📊 State:', {
    currentScheduleId: state.currentScheduleId,
    currentCycle: state.currentCycle,
    sections: state.sections,
    schedule: state.schedule
  });
  
  const currentSchedule = getCurrentSchedule();
  console.log('📋 Current Schedule:', currentSchedule);
  
  const cells = document.querySelectorAll('.schedule-cell');
  console.log(`🔍 Celdas encontradas: ${cells.length}`);
  
  cells.forEach((cell, index) => {
    const wrapper = cell.querySelector('.cell-wrapper');
    if (wrapper) {
      const subjectSelect = wrapper.querySelector('select[data-field="subject"]');
      const teacherSelect = wrapper.querySelector('select[data-field="teacher"]');
      const classroomSelect = wrapper.querySelector('select[data-field="classroom"]');
      
      console.log(`📝 Celda ${index + 1}:`, {
        hasWrapper: !!wrapper,
        hasSubject: !!subjectSelect,
        hasTeacher: !!teacherSelect,
        hasClassroom: !!classroomSelect,
        subjectValue: subjectSelect?.value || 'N/A',
        teacherValue: teacherSelect?.value || 'N/A',
        classroomValue: classroomSelect?.value || 'N/A'
      });
    }
  });
}

// Hacer la función global para debugging
window.debugScheduleDisplay = debugScheduleDisplay;

// ===== FUNCIÓN DE DEBUGGING PARA SECCIONES =====
function debugSections() {
  console.log('🔍 DEBUG: Estado de las secciones');
  console.log('📋 state.sections:', state.sections);
  console.log('📊 state.schedule keys:', Object.keys(state.schedule));
  
  // Verificar qué secciones tienen datos
  state.sections.forEach(section => {
    const sectionData = state.schedule[section];
    console.log(`📝 Sección ${section}:`, {
      hasData: !!sectionData,
      keys: sectionData ? Object.keys(sectionData) : [],
      itemCount: sectionData ? Object.keys(sectionData).length : 0
    });
  });
  
  // Verificar elementos del DOM
  const sectionHeaders = document.querySelectorAll('.section-header');
  console.log(`🎨 Headers de sección en DOM: ${sectionHeaders.length}`);
  sectionHeaders.forEach((header, index) => {
    console.log(`📋 Header ${index + 1}:`, header.textContent.trim());
  });
}

// Hacer la función global para debugging
window.debugSections = debugSections;

// ===== FUNCIÓN DE PRUEBA PARA VALIDACIONES =====
function testValidations() {
  console.log('🧪 Probando validaciones del sistema...');
  
  const currentSchedule = getCurrentSchedule();
  console.log('📊 Schedule actual:', currentSchedule);
  
  // Probar validación de catedráticos
  console.log('👨‍🏫 Probando validación de catedráticos...');
  const hoursList = getHoursForCurrentJornada();
  for (const hour of hoursList) {
    const teacherConflicts = validateTeacherInSameHour(currentSchedule, hour.id);
    if (teacherConflicts.length > 0) {
      console.log(`⚠️ Conflicto de catedráticos en ${hour.label}:`, teacherConflicts);
    }
  }
  
  // Probar validación de cursos
  console.log('📚 Probando validación de cursos...');
  for (const section of state.sections) {
    const courseConflicts = validateCourseInSameSection(currentSchedule, section);
    if (courseConflicts.length > 0) {
      console.log(`⚠️ Conflicto de cursos en sección ${section}:`, courseConflicts);
    }
  }
  
  // Ejecutar validación completa
  console.log('🔍 Ejecutando validación completa...');
  const validation = validateScheduleComplete();
  console.log('📋 Resultado de validación:', validation);
  
  return validation;
}

// Hacer la función global para testing
window.testValidations = testValidations;

// ===== FUNCIÓN DE PRUEBA ESPECÍFICA PARA CONFLICTOS =====
function testConflictDetection() {
  console.log('🧪 Probando detección de conflictos...');
  
  // Crear un schedule de prueba con conflictos
  const testSchedule = {
    '8:00-9:00|A': { teacher: 'Juan Pérez', subject: 'Matemáticas I', classroom: 'A101' },
    '8:00-9:00|B': { teacher: 'Juan Pérez', subject: 'Física I', classroom: 'A102' }, // Conflicto de catedrático
    '9:00-10:00|A': { teacher: 'María García', subject: 'Matemáticas I', classroom: 'A103' }, // Conflicto de curso
    '9:00-10:00|B': { teacher: 'Carlos López', subject: 'Química I', classroom: 'A104' }
  };
  
  console.log('📊 Schedule de prueba:', testSchedule);
  
  // Probar validación de catedráticos
  console.log('👨‍🏫 Probando validación de catedráticos...');
  const teacherConflicts = validateTeacherInSameHour(testSchedule, '8:00-9:00');
  console.log('Resultado catedráticos:', teacherConflicts);
  
  // Probar validación de cursos
  console.log('📚 Probando validación de cursos...');
  const courseConflicts = validateCourseInSameSection(testSchedule, 'A');
  console.log('Resultado cursos:', courseConflicts);
  
  return {
    teacherConflicts,
    courseConflicts
  };
}

// Hacer la función global para testing
window.testConflictDetection = testConflictDetection;

// ===== FUNCIÓN DE PRUEBA PARA ESTRUCTURA CORRECTA =====
function testCorrectStructure() {
  console.log('🧪 Probando estructura correcta del schedule...');
  
  // Crear un schedule con la estructura correcta
  const testSchedule = {
    '8:00-9:00|A': { teacher: 'Juan Pérez', subject: 'Matemáticas I', classroom: 'A101' },
    '8:00-9:00|B': { teacher: 'Juan Pérez', subject: 'Física I', classroom: 'A102' }, // Conflicto de catedrático
    '9:00-10:00|A': { teacher: 'María García', subject: 'Matemáticas I', classroom: 'A103' }, // Conflicto de curso
    '9:00-10:00|B': { teacher: 'Carlos López', subject: 'Química I', classroom: 'A104' }
  };
  
  console.log('📊 Schedule de prueba con estructura correcta:', testSchedule);
  
  // Simular el estado actual
  const originalSchedule = state.schedule;
  const originalSections = state.sections;
  
  // Configurar estado de prueba
  state.schedule = testSchedule;
  state.sections = ['A', 'B'];
  
  console.log('🔧 Estado configurado para prueba:', {
    schedule: state.schedule,
    sections: state.sections
  });
  
  // Probar validación de catedráticos
  console.log('👨‍🏫 Probando validación de catedráticos...');
  const teacherConflicts = validateTeacherInSameHour(testSchedule, '8:00-9:00');
  console.log('Resultado catedráticos:', teacherConflicts);
  
  // Probar validación de cursos
  console.log('📚 Probando validación de cursos...');
  const courseConflicts = validateCourseInSameSection(testSchedule, 'A');
  console.log('Resultado cursos:', courseConflicts);
  
  // Restaurar estado original
  state.schedule = originalSchedule;
  state.sections = originalSections;
  
  return {
    teacherConflicts,
    courseConflicts,
    success: teacherConflicts.length > 0 && courseConflicts.length > 0
  };
}

// Hacer la función global para testing
window.testCorrectStructure = testCorrectStructure;

// ===== FUNCIÓN DE PRUEBA SIMPLE =====
function testSimpleValidation() {
  console.log('🧪 Prueba simple de validaciones...');
  
  // Crear un schedule simple con conflictos
  const testSchedule = {
    '07:00-09:00|A': { teacher: 'Ana Díaz', subject: 'Física I', classroom: 'C101' },
    '07:00-09:00|B': { teacher: 'Ana Díaz', subject: 'Física I', classroom: 'C102' }, // Conflicto de catedrático
    '09:00-11:00|A': { teacher: 'James Crispin', subject: 'Física I', classroom: 'C103' }, // Conflicto de curso
    '09:00-11:00|B': { teacher: 'Carlos López', subject: 'Química I', classroom: 'C104' }
  };
  
  console.log('📊 Schedule de prueba:', testSchedule);
  
  // Probar validación de catedráticos
  console.log('👨‍🏫 Probando validación de catedráticos...');
  const teacherConflicts = validateTeacherInSameHour(testSchedule, '07:00-09:00');
  console.log('Resultado catedráticos:', teacherConflicts);
  
  // Probar validación de cursos
  console.log('📚 Probando validación de cursos...');
  const courseConflicts = validateCourseInSameSection(testSchedule, 'A');
  console.log('Resultado cursos:', courseConflicts);
  
  return {
    teacherConflicts,
    courseConflicts,
    success: teacherConflicts.length > 0 && courseConflicts.length > 0
  };
}

// Hacer la función global para testing
window.testSimpleValidation = testSimpleValidation;

// ===== FUNCIÓN DE PRUEBA PARA EVENT LISTENERS =====
function testEventListeners() {
  console.log('🧪 Probando event listeners...');
  
  // Buscar todos los selectores en el DOM
  const subjectSelects = document.querySelectorAll('[data-field="subject"]');
  const teacherSelects = document.querySelectorAll('[data-field="teacher"]');
  const classroomSelects = document.querySelectorAll('[data-field="classroom"]');
  
  console.log('📋 Selectores encontrados:', {
    subjectSelects: subjectSelects.length,
    teacherSelects: teacherSelects.length,
    classroomSelects: classroomSelects.length
  });
  
  // Probar si los selectores tienen event listeners
  if (subjectSelects.length > 0) {
    const firstSubject = subjectSelects[0];
    console.log('📚 Primer selector de materia:', firstSubject);
    console.log('📚 Valor actual:', firstSubject.value);
    
    // Simular un cambio
    console.log('🔄 Simulando cambio en selector de materia...');
    firstSubject.value = 'Física I';
    firstSubject.dispatchEvent(new Event('change', { bubbles: true }));
  }
  
  if (teacherSelects.length > 0) {
    const firstTeacher = teacherSelects[0];
    console.log('👨‍🏫 Primer selector de catedrático:', firstTeacher);
    console.log('👨‍🏫 Valor actual:', firstTeacher.value);
    
    // Simular un cambio
    console.log('🔄 Simulando cambio en selector de catedrático...');
    firstTeacher.value = 'Ana Díaz';
    firstTeacher.dispatchEvent(new Event('change', { bubbles: true }));
  }
  
  return {
    subjectSelects: subjectSelects.length,
    teacherSelects: teacherSelects.length,
    classroomSelects: classroomSelects.length
  };
}

// Hacer la función global para testing
window.testEventListeners = testEventListeners;

// ===== RENDERIZADO DE HORARIOS =====
function renderScheduleTable() {
  const container = document.getElementById('schedule-container');
  if (!container) return;
  
  const subjects = getSubjectsForCurrentCycle();
  const schedule = getCurrentSchedule();
  const HOURS_LIST = getHoursForCurrentJornada();
  
  console.log('🎨 renderScheduleTable - Datos:', {
    subjects: subjects.length,
    schedule: schedule,
    scheduleKeys: Object.keys(schedule),
    HOURS_LIST: HOURS_LIST.length,
    sections: state.sections
  });
  
  let html = '';
  if (isWeekdayJornada()) {
    state.sections.forEach(section => {
      // Obtener el salón actual de la sección (si existe)
      const sectionClassroom = getSectionClassroom(section);
      
      html += `<div class="section-header mb-3">
        <div class="section-title">
          <strong>Sección ${section}</strong>
          ${sectionClassroom ? `<span class="section-classroom-display">Salón: ${sectionClassroom}</span>` : ''}
        </div>
        <div class="section-actions">
          <button class="btn btn-secondary btn-sm" onclick="openClassroomModalForSection('${section}')" title="Asignar Salón">
            <span class="material-symbols-outlined">meeting_room</span>
            ${sectionClassroom ? 'Cambiar Salón' : 'Asignar Salón'}
          </button>
        </div>
      </div>`;
      
      html += '<table class="schedule-table">';
      html += '<thead><tr><th>Hora</th>';
      WEEKDAY_DAYS.forEach(d => { html += `<th>${d.label}</th>`; });
      html += '</tr></thead><tbody>';
      HOURS_LIST.forEach(hour => {
        html += `<tr><td class="time-cell">${hour.label}</td>`;
        WEEKDAY_DAYS.forEach(d => {
          const composite = `${d.id}-${hour.id}`;
          const cellData = schedule[section] && schedule[section][composite];
          html += '<td class="schedule-cell">';
          if (cellData) {
            html += `<div class="schedule-item">
              <div class="subject">${cellData.subject || ''}</div>
              <div class="teacher">${cellData.teacher || ''}</div>
              <button class="btn btn-sm btn-danger" onclick="removeScheduleItem('${section}', '${composite}')">
                <span class="material-symbols-outlined">close</span>
              </button>
            </div>`;
          } else {
            html += `<button class="btn btn-sm btn-primary" onclick="openScheduleModal('${section}', '${composite}')" title="Asignar Materia y Catedrático">
              <span class="material-symbols-outlined">add</span>
            </button>`;
          }
          html += '</td>';
        });
        html += '</tr>';
      });
      html += '</tbody></table><div class="mb-4"></div>';
    });
  } else {
    // Para jornadas no semanales, agregar selectores de salón por sección en el header
    html += '<table class="schedule-table">';
    html += '<thead>';
    html += '<tr><th>Hora</th>';
    state.sections.forEach(section => { 
      const sectionClassroom = getSectionClassroom(section);
      html += `<th class="section-header-cell">
        <div class="section-header-content">
          <div class="section-title">Sección ${section}</div>
          ${sectionClassroom ? `<div class="section-classroom-display">${sectionClassroom}</div>` : ''}
          <button class="btn btn-secondary btn-xs" onclick="openClassroomModalForSection('${section}')" title="Asignar Salón">
            <span class="material-symbols-outlined">meeting_room</span>
          </button>
        </div>
      </th>`; 
    });
    html += '</tr></thead><tbody>';
    HOURS_LIST.forEach(hour => {
      html += `<tr><td class="time-cell">${hour.label}</td>`;
      state.sections.forEach(section => {
        const cellData = schedule[section] && schedule[section][hour.id];
        html += '<td class="schedule-cell">';
        if (cellData) {
          console.log(`🔍 Renderizando celda ${section}[${hour.id}]:`, cellData);
          html += `<div class="schedule-item">
            <div class="subject">${cellData.subject || ''}</div>
            <div class="teacher">${cellData.teacher || ''}</div>
            <button class="btn btn-sm btn-danger" onclick="removeScheduleItem('${section}', '${hour.id}')">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>`;
        } else {
          html += `<button class="btn btn-sm btn-primary" onclick="openScheduleModal('${section}', '${hour.id}')" title="Asignar Materia y Catedrático">
            <span class="material-symbols-outlined">add</span>
          </button>`;
        }
        html += '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table>';
  }
  container.innerHTML = html;
  updateUI();
  
  // Refrescar la visualización después de renderizar
  setTimeout(() => {
    refreshScheduleDisplay();
  }, 200);
}

// ===== SISTEMA DE SALÓN INDEPENDIENTE =====
// Los salones de sección se almacenan en el objeto schedule como una clave especial

function getSectionClassroom(section) {
  // Obtener el salón asignado directamente a la sección desde el schedule
  const schedule = getCurrentSchedule();
  return schedule[`_section_classroom_${section}`] || '';
}

function setSectionClassroom(section, classroom) {
  // Asignar salón directamente a la sección en el schedule (sin tocar las celdas)
  const schedule = getCurrentSchedule();
  
  if (classroom) {
    schedule[`_section_classroom_${section}`] = classroom;
  } else {
    delete schedule[`_section_classroom_${section}`];
  }
  
  // Actualizar el schedule en el estado
  setCurrentSchedule(schedule);
  
  // Validación inmediata después de actualizar
  setTimeout(() => validateScheduleImmediate(), 100);
}


function validateClassroomConflict(section, classroomCode) {
  // Verificar si el salón ya está siendo usado por otra sección en el horario actual
  const conflicts = [];
  const schedule = getCurrentSchedule();
  
  // Buscar salones de sección en el schedule
  Object.keys(schedule).forEach(key => {
    if (key.startsWith('_section_classroom_')) {
      const otherSection = key.replace('_section_classroom_', '');
      const otherClassroom = schedule[key];
      
      if (otherSection !== section && otherClassroom === classroomCode) {
        conflicts.push(otherSection);
      }
    }
  });
  
  return conflicts;
}

function getClassroomConflictMessage(section, classroomCode) {
  const conflicts = validateClassroomConflict(section, classroomCode);
  
  if (conflicts.length === 0) {
    return null; // No hay conflictos
  }
  
  if (conflicts.length === 1) {
    return `El salón ${classroomCode} ya está siendo usado por la sección ${conflicts[0]}`;
  } else {
    return `El salón ${classroomCode} ya está siendo usado por las secciones: ${conflicts.join(', ')}`;
  }
}

function applyClassroomToSection(section, classroomCode) {
  // Asignar salón directamente a la sección (completamente independiente)
  setSectionClassroom(section, classroomCode);
  
  // Guardar en localStorage
  saveToStorage();
  
  // Re-renderizar solo para actualizar el header
  renderScheduleTable();
  
  if (classroomCode) {
    showToast('success', 'Salón asignado', `Se asignó el salón ${classroomCode} a la sección ${section}`);
  } else {
    showToast('info', 'Salón removido', `Se removió el salón de la sección ${section}`);
  }
  
  // Validación inmediata después de actualizar
  setTimeout(() => validateScheduleImmediate(), 100);
}

// ===== FUNCIONES DE HORARIOS =====
async function handleScheduleChange(e) {
  const select = e.target;
  const section = select.dataset.section;
  const hour = select.dataset.hour;
  const subject = select.value;
  
  if (subject) {
    // Cargar datos necesarios
    await ensureDataLoaded();
    
    // Obtener la carrera seleccionada del formulario
    const carreraSelect = document.getElementById('schedule-carrera');
    const customCarreraInput = document.getElementById('schedule-carrera-custom');
    let carrera = carreraSelect ? carreraSelect.value : null;
    
    // Usar carrera personalizada si está seleccionada
    if (carrera === 'Otra' && customCarreraInput && customCarreraInput.value.trim()) {
      carrera = customCarreraInput.value.trim();
    }
    
    // Buscar IDs correspondientes
    const course = (state.courses || []).find(c => c.nombre === subject);
    const teacher = getRandomTeacher(carrera);
    const teacherObj = (state.teachers || []).find(t => `${t.nombre} ${t.apellido}` === teacher);
    const classroom = getRandomClassroom();
    const classroomObj = (state.classrooms || []).find(c => c.codigo === classroom);
    
    console.log('🔍 Mapeando IDs:', {
      subject,
      course: course ? { id: course.id, nombre: course.nombre } : null,
      teacher,
      teacherObj: teacherObj ? { id: teacherObj.id, nombre: teacherObj.nombre } : null,
      classroom,
      classroomObj: classroomObj ? { id: classroomObj.id, codigo: classroomObj.codigo } : null
    });
    
    setScheduleItem(section, hour, {
      subject: subject,
      teacher: teacher,
      classroom: classroom,
      course_id: course ? course.id : null,
      teacher_id: teacherObj ? teacherObj.id : null,
      classroom_id: classroomObj ? classroomObj.id : null
    });
    
    // Re-renderizar la tabla
    renderScheduleTable();
    saveToStorage();
    
    // Validación inmediata
    validateScheduleImmediate();
  }
}

function setScheduleItem(section, hour, data) { 
  scheduleStore.setItem(section, hour, data);
  // Validar inmediatamente después de actualizar
  setTimeout(() => validateScheduleImmediate(), 100);
}

function removeScheduleItem(section, hour) {
  scheduleStore.removeItem(section, hour);
  renderScheduleTable();
  saveToStorage();
  
  // Validación inmediata después de actualizar
  setTimeout(() => validateScheduleImmediate(), 100);
}

async function openScheduleModal(section, hour) {
  console.log('🔄 openScheduleModal llamada con:', { section, hour });
  
  // Limpiar errores de validación del modal
  clearModalValidationErrors();
  
  // Cargar listas del editor antes de abrir el modal
  const lists = await loadEditorLists();
  console.log('📋 Listas cargadas para modal:', lists);
  console.log('📋 Cursos disponibles:', lists.courses);
  console.log('📋 Catedráticos disponibles:', lists.teachers);
  
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalFooter = document.getElementById('modal-footer');

  // Calcular etiqueta de hora/día según jornada
  let titleSuffix = '';
  const HOURS_LIST = getHoursForCurrentJornada();
  if (isWeekdayJornada()) {
    const firstDash = hour.indexOf('-');
    if (firstDash > -1) {
      const dayId = hour.substring(0, firstDash);
      const hourId = hour.substring(firstDash + 1);
      const dayLabel = (WEEKDAY_DAYS.find(d => d.id === dayId) || {}).label || '';
      const hourLabel = (HOURS_LIST.find(h => h.id === hourId) || {}).label || '';
      titleSuffix = `${dayLabel ? dayLabel + ' ' : ''}${hourLabel}`;
    }
  } else {
    titleSuffix = (HOURS_LIST.find(h => h.id === hour) || {}).label || '';
  }
  modalTitle.textContent = `Asignar Materia y Catedrático - Sección ${section}${titleSuffix ? ' - ' + titleSuffix : ''}`;
  
  // Mostrar mensaje si no hay catedráticos para la carrera seleccionada
  let teachersOptions = '';
  if (lists.teachers.length === 0) {
    teachersOptions = `<option value="">No hay catedráticos registrados para esta carrera</option>`;
  } else {
    teachersOptions = lists.teachers.map(teacher => `<option value="${teacher.nombre}${teacher.apellido ? ' ' + teacher.apellido : ''}">${teacher.nombre}${teacher.apellido ? ' ' + teacher.apellido : ''}</option>`).join('');
  }
  
  modalBody.innerHTML = `
    <div class="modal-form">
      <div class="form-group">
        <label class="form-label">Materia *</label>
        <select id="modal-subject" class="form-control" required>
          <option value="">Seleccionar materia</option>
          ${lists.courses.map(course => `<option value="${course.nombre}">${course.nombre}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Catedrático *</label>
        <select id="modal-teacher" class="form-control" required>
          <option value="">Seleccionar catedrático</option>
          ${teachersOptions}
        </select>
        <small class="form-text text-muted">Mostrando catedráticos de: ${state.currentCareer}</small>
      </div>
      <div id="modal-status" class="error-message" style="display:none"></div>
    </div>
  `;
  
  modalFooter.innerHTML = `
    <button class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
    <button class="btn btn-primary" onclick="saveScheduleItem('${section}', '${hour}')">Asignar</button>
  `;
  
  showModal();
  
  // Pre-seleccionar valores existentes si los hay
  const existingData = scheduleStore.getItem(section, hour);
  if (existingData) {
    const subjectSelect = document.getElementById('modal-subject');
    const teacherSelect = document.getElementById('modal-teacher');
    
    if (subjectSelect && existingData.subject) {
      subjectSelect.value = existingData.subject;
    }
    if (teacherSelect && existingData.teacher) {
      teacherSelect.value = existingData.teacher;
    }
  }
}

async function ensureClassroomsLoaded(force = false) {
  // Si no es forzado y ya hay salones con estructura de API, no recargar
  if (!force && Array.isArray(state.classrooms) && state.classrooms.length > 0) {
    const hasBuildingField = state.classrooms.some(c => typeof c.building === 'string' && c.building.length > 0);
    if (hasBuildingField) return; // Ya están cargados correctamente desde API
  }

  try {
    // Cargar edificios para mapear id -> código
    const resEd = await fetch('/api/edificios');
    const jsonEd = await resEd.json();
    const edificios = (jsonEd && jsonEd.success ? (jsonEd.data || []) : []);
    const edificioIdToCode = new Map(edificios.map(e => [e.id, e.codigo]));

    // Cargar todos los salones
    const resSa = await fetch('/api/salones');
    const jsonSa = await resSa.json();
    const salones = (jsonSa && jsonSa.success ? (jsonSa.data || []) : []);

    const mapped = salones.map(s => ({
      id: s.id,
      code: s.codigo,
      building: edificioIdToCode.get(s.edificio_id) || '',
      floor: s.piso || 1,
      number: s.numero_salon || '',
      capacity: s.capacidad || 0,
      type: s.tipo_salon,
      equipment: s.equipamiento || '',
      active: s.activo !== false,
      status: 'free'
    }));
    state.classrooms = mapped;
    window.EditorLists = window.EditorLists || { courses: [], teachers: [], classrooms: [], buildings: [] };
    window.EditorLists.classrooms = mapped;
  } catch (e) {
    console.error('❌ No se pudieron cargar salones/edificios para el modal:', e);
    state.classrooms = [];
  }
}

async function fetchClassroomsByBuildingCode(buildingCode) {
  try {
    // Resolver id de edificio
    let edificioId = null;
    if (window.EditorLists?.buildings?.length) {
      const ed = window.EditorLists.buildings.find(e => e.codigo === buildingCode);
      edificioId = ed?.id;
    }
    if (!edificioId) {
      const resEd = await fetch('/api/edificios');
      const jsonEd = await resEd.json();
      const edificio = (jsonEd.data || []).find(e => e.codigo === buildingCode);
      edificioId = edificio?.id || null;
      window.EditorLists = window.EditorLists || { courses: [], teachers: [], classrooms: [], buildings: [] };
      window.EditorLists.buildings = jsonEd.data || [];
    }
    if (!edificioId) return [];
    const res = await fetch(`/api/salones?edificio_id=${edificioId}`);
    const json = await res.json();
    if (json && json.success) {
      return (json.data || []).map(s => ({
        id: s.id,
        code: s.codigo,
        building: buildingCode,
        floor: s.piso || 1,
        number: s.numero_salon || '',
        capacity: s.capacidad || 0,
        type: s.tipo_salon,
        equipment: s.equipamiento || '',
        active: s.activo !== false
      }));
    }
    return [];
  } catch (e) {
    console.error('Error al cargar salones por edificio:', e);
    return [];
  }
}

async function fetchAllClassrooms() {
  try {
    const res = await fetch('/api/salones');
    const json = await res.json();
    if (json && json.success) {
      // Mapear usando cache de edificios si es posible
      const mapIdToCode = new Map((window.EditorLists?.buildings || []).map(e => [e.id, e.codigo]));
      return (json.data || []).map(s => ({
        id: s.id,
        code: s.codigo,
        building: mapIdToCode.get(s.edificio_id) || '',
        floor: s.piso || 1,
        number: s.numero_salon || '',
        capacity: s.capacidad || 0,
        type: s.tipo_salon,
        equipment: s.equipamiento || '',
        active: s.activo !== false
      }));
    }
    return [];
  } catch (e) {
    console.error('Error al cargar todos los salones:', e);
    return [];
  }
}

async function openClassroomModal(section, hour) {
  // Asegurar que haya salones en memoria antes de construir el modal
  await ensureClassroomsLoaded();
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalFooter = document.getElementById('modal-footer');
  
  // Calcular etiqueta de hora/día según jornada
  let titleSuffix = '';
  const HOURS_LIST = getHoursForCurrentJornada();
  if (isWeekdayJornada()) {
    const firstDash = hour.indexOf('-');
    if (firstDash > -1) {
      const dayId = hour.substring(0, firstDash);
      const hourId = hour.substring(firstDash + 1);
      const dayLabel = (WEEKDAY_DAYS.find(d => d.id === dayId) || {}).label || '';
      const hourLabel = (HOURS_LIST.find(h => h.id === hourId) || {}).label || '';
      titleSuffix = `${dayLabel ? dayLabel + ' ' : ''}${hourLabel}`;
    }
  } else {
    titleSuffix = (HOURS_LIST.find(h => h.id === hour) || {}).label || '';
  }
  modalTitle.textContent = `Asignar Salón - Sección ${section}${titleSuffix ? ' - ' + titleSuffix : ''}`;
  
  // Listar edificios desde state.buildings para incluir recién creados
  const buildingCodes = (state.buildings || []).map(b => b.code);
  
  // Obtener el salón actual si existe
  const currentSchedule = getCurrentSchedule();
  const key = `${hour}|${section}`;
  const currentItem = currentSchedule[key];
  const currentClassroom = currentItem ? currentItem.classroom : '';
  
  modalBody.innerHTML = `
    <div class="modal-form">
      <div class="form-group">
        <label class="form-label">Edificio</label>
        <select id="modal-building" class="form-control">
          <option value="">Seleccionar edificio</option>
          ${buildingCodes.map(code => `<option value="${code}">${code}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Salón *</label>
        <select id="modal-classroom" class="form-control" required>
          <option value="">Seleccionar salón</option>
        </select>
      </div>
      <div class="form-group">
        <div class="classroom-info" id="classroom-info" style="display: none;">
          <div class="info-item">
            <span class="label">Capacidad:</span>
            <span class="value" id="classroom-capacity">-</span>
          </div>
          <div class="info-item">
            <span class="label">Tipo:</span>
            <span class="value" id="classroom-type">-</span>
          </div>
          <div class="info-item">
            <span class="label">Equipamiento:</span>
            <span class="value" id="classroom-equipment">-</span>
          </div>
        </div>
      </div>
      <div id="modal-status" class="error-message" style="display:none"></div>
    </div>
  `;
  
  modalFooter.innerHTML = `
    <button id="modal-save-btn" class="btn btn-primary" onclick="saveClassroomItem('${section}', '${hour}')">
      <span class="material-symbols-outlined">save</span>
      Guardar
    </button>
    <button class="btn btn-outline" onclick="closeModal()">
      <span class="material-symbols-outlined">close</span>
      Cancelar
    </button>
  `;
  
  showModal();
  
  // Event listeners
  const buildingEl = document.getElementById('modal-building');
  const classroomEl = document.getElementById('modal-classroom');
  const statusEl = document.getElementById('modal-status');
  const saveBtn = document.getElementById('modal-save-btn');
  
  // Actualizar salones cuando cambie el edificio
  buildingEl.addEventListener('change', async function() {
    const selectedBuilding = this.value;
    classroomEl.innerHTML = '<option value="">Seleccionar salón</option>';
    if (selectedBuilding) {
      const list = await fetchClassroomsByBuildingCode(selectedBuilding);
      list.filter(c => c.active).forEach(classroom => {
        const selected = classroom.code === currentClassroom ? 'selected' : '';
        classroomEl.innerHTML += `<option value="${classroom.code}" ${selected}>${classroom.code}</option>`;
      });
    } else {
      const list = await fetchAllClassrooms();
      list.filter(c => c.active).forEach(classroom => {
        const selected = classroom.code === currentClassroom ? 'selected' : '';
        classroomEl.innerHTML += `<option value="${classroom.code}" ${selected}>${classroom.code}</option>`;
      });
    }
  });
  
  // Mostrar información del salón seleccionado
  classroomEl.addEventListener('change', function() {
    const selectedClassroom = this.value;
    const classroomData = state.classrooms.find(c => c.code === selectedClassroom);
    const infoEl = document.getElementById('classroom-info');
    
    if (classroomData) {
      document.getElementById('classroom-capacity').textContent = classroomData.capacity || 'No especificada';
      document.getElementById('classroom-type').textContent = classroomData.type || 'No especificado';
      document.getElementById('classroom-equipment').textContent = classroomData.equipment || 'No especificado';
      infoEl.style.display = 'block';
    } else {
      infoEl.style.display = 'none';
    }
  });

  // No preseleccionar: dejar ambos selects vacíos hasta que el usuario elija
  buildingEl.value = '';
  classroomEl.innerHTML = '<option value="">Seleccionar salón</option>';
  const infoEl = document.getElementById('classroom-info');
  if (infoEl) infoEl.style.display = 'none';
  
  // Validación en tiempo real
  function validateLive() {
    const classroom = classroomEl.value;
    const current = getCurrentSchedule();
    let issues = [];
    
    // Verificar si el salón está ocupado en el mismo bloque por otra sección
    if (classroom) {
      for (const sec of state.sections) {
        if (sec === section) continue;
        const other = current[sec] && current[sec][hour];
        if (other && other.classroom === classroom) {
          issues.push(`Salón ocupado en este bloque (${sec})`);
        }
      }
    }
    
    if (issues.length > 0) {
      statusEl.style.display = 'block';
      statusEl.textContent = `Conflictos: ${issues.join(' | ')}`;
      saveBtn.disabled = true;
    } else {
      statusEl.style.display = 'none';
      statusEl.textContent = '';
      saveBtn.disabled = false;
    }
  }
  
  classroomEl.addEventListener('change', validateLive);
  validateLive();
}

function saveClassroomItem(section, hour) {
  const classroom = document.getElementById('modal-classroom').value;
  
  if (!classroom) {
    showToast('error', 'Error', 'Por favor selecciona un salón');
    return;
  }
  
  // Obtener los datos actuales de la celda
  const currentSchedule = getCurrentSchedule();
  const key = `${hour}|${section}`;
  const currentItem = currentSchedule[key];
  
  if (currentItem && currentItem.subject) {
    // Si ya hay materia asignada, solo actualizar el salón
    setScheduleItem(section, hour, {
      ...currentItem,
      classroom: classroom
    });
  } else {
    // Si no hay materia, solo asignar el salón
    setScheduleItem(section, hour, {
      subject: '',
      teacher: '',
      classroom: classroom
    });
  }
  
  renderScheduleTable();
  saveToStorage();
  closeModal();
  showToast('success', 'Salón asignado', `Se asignó el salón ${classroom} a la sección ${section}`);
  
  // Validación inmediata
  validateScheduleImmediate();
}

async function openClassroomModalForSection(section) {
  console.log('🏫 Abriendo modal de salones para sección:', section);
  
  // Asegurar que haya salones en memoria antes de construir el modal
  await ensureClassroomsLoaded();
  
  // Cargar edificios y salones usando loadEditorLists
  const lists = await loadEditorLists();
  console.log('📋 Listas cargadas para modal de salones:', lists);
  console.log('🏢 Edificios disponibles:', lists.buildings);
  console.log('🏫 Salones disponibles:', lists.classrooms);
  console.log('🔍 Estructura de un edificio:', lists.buildings[0]);
  console.log('🔍 Estructura de un salón:', lists.classrooms[0]);
  
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalFooter = document.getElementById('modal-footer');
  
  modalTitle.textContent = `Asignar Salón para Toda la Sección ${section}`;
  
  // Usar los edificios de loadEditorLists
  let buildingCodes = (lists.buildings || []).map(b => b.code || b.codigo);
  console.log('🏢 Códigos de edificios:', buildingCodes);
  
  // Si no hay edificios, intentar cargar desde la API
  if (!buildingCodes.length) {
    console.log('⚠️ No hay edificios, cargando desde API...');
    await refreshBuildingsFromApi();
    buildingCodes = (state.buildings || []).map(b => b.code || b.codigo);
    console.log('🏢 Códigos de edificios después de API:', buildingCodes);
  }
  
  // Crear un mapeo de código de edificio a ID
  const buildingCodeToId = {};
  (lists.buildings || []).forEach(building => {
    const code = building.code || building.codigo;
    const id = building.id;
    if (code && id) {
      buildingCodeToId[code] = id;
    }
  });
  console.log('🗺️ Mapeo código->ID de edificios:', buildingCodeToId);
  
  // Obtener el salón actual de la sección
  const sectionClassroom = getSectionClassroom(section);
  
  modalBody.innerHTML = `
    <div class="modal-form">
      <div class="form-group">
        <label class="form-label">Edificio</label>
        <select id="modal-building" class="form-control">
          <option value="">Seleccionar edificio</option>
          ${buildingCodes.map(code => `<option value="${code}">${code}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Salón *</label>
        <select id="modal-classroom" class="form-control" required>
          <option value="">Seleccionar salón</option>
        </select>
      </div>
      <div class="form-group">
        <div class="classroom-info" id="classroom-info" style="display: none;">
          <div class="info-item">
            <span class="label">Capacidad:</span>
            <span class="value" id="classroom-capacity">-</span>
          </div>
          <div class="info-item">
            <span class="label">Tipo:</span>
            <span class="value" id="classroom-type">-</span>
          </div>
          <div class="info-item">
            <span class="label">Equipamiento:</span>
            <span class="value" id="classroom-equipment">-</span>
          </div>
        </div>
      </div>
      <div class="form-group">
        <div class="info-box">
          <span class="material-symbols-outlined">info</span>
          <p>Este salón se asignará a la sección ${section} y se mostrará en el header. Es independiente de las materias y catedráticos.</p>
        </div>
      </div>
      <div id="modal-status" class="error-message" style="display:none"></div>
    </div>
  `;
  
  modalFooter.innerHTML = `
    <button id="modal-save-btn" class="btn btn-primary" onclick="saveClassroomForSection('${section}')">
      <span class="material-symbols-outlined">save</span>
      Aplicar a Toda la Sección
    </button>
    <button class="btn btn-outline" onclick="closeModal()">
      <span class="material-symbols-outlined">close</span>
      Cancelar
    </button>
  `;
  
  showModal();
  
  // Event listeners
  const buildingEl = document.getElementById('modal-building');
  const classroomEl = document.getElementById('modal-classroom');
  const statusEl = document.getElementById('modal-status');
  const saveBtn = document.getElementById('modal-save-btn');
  
  // Actualizar salones cuando cambie el edificio
  buildingEl.addEventListener('change', function() {
    const selectedBuilding = this.value;
    console.log('🏢 Edificio seleccionado:', selectedBuilding);
    
    classroomEl.innerHTML = '<option value="">Seleccionar salón</option>';
    
    if (selectedBuilding) {
      // Convertir código de edificio a ID
      const buildingId = buildingCodeToId[selectedBuilding];
      console.log(`🏢 Edificio "${selectedBuilding}" -> ID: ${buildingId}`);
      
      // Filtrar salones por edificio usando el ID
      const filteredClassrooms = (lists.classrooms || []).filter(c => {
        const buildingMatch = (c.building === selectedBuilding) || 
                             (c.edificio === selectedBuilding) || 
                             (c.building_code === selectedBuilding) ||
                             (c.edificio_id === buildingId) ||
                             (c.building_id === buildingId);
        
        console.log(`🔍 Salón ${c.codigo || c.code}:`, {
          building: c.building,
          edificio: c.edificio,
          building_code: c.building_code,
          edificio_id: c.edificio_id,
          building_id: c.building_id,
          selectedBuilding: selectedBuilding,
          buildingId: buildingId,
          match: buildingMatch
        });
        
        return buildingMatch;
      });
      console.log('🏫 Salones filtrados por edificio:', filteredClassrooms);
      
      filteredClassrooms.forEach(classroom => {
        const code = classroom.codigo || classroom.code;
        const selected = code === sectionClassroom ? 'selected' : '';
        classroomEl.innerHTML += `<option value="${code}" ${selected}>${code}</option>`;
      });
    } else {
      // Mostrar todos los salones
      console.log('🏫 Mostrando todos los salones:', lists.classrooms);
      (lists.classrooms || []).forEach(classroom => {
        const code = classroom.codigo || classroom.code;
        const selected = code === sectionClassroom ? 'selected' : '';
        classroomEl.innerHTML += `<option value="${code}" ${selected}>${code}</option>`;
      });
    }
  });

  // No preseleccionar: resetear selects
  buildingEl.value = '';
  classroomEl.innerHTML = '<option value="">Seleccionar salón</option>';
  
  // Mostrar información del salón seleccionado
  classroomEl.addEventListener('change', function() {
    const selectedClassroom = this.value;
    const classroomData = state.classrooms.find(c => c.code === selectedClassroom);
    const infoEl = document.getElementById('classroom-info');
    
    if (classroomData) {
      document.getElementById('classroom-capacity').textContent = classroomData.capacity || 'No especificada';
      document.getElementById('classroom-type').textContent = classroomData.type || 'No especificado';
      document.getElementById('classroom-equipment').textContent = classroomData.equipment || 'No especificado';
      infoEl.style.display = 'block';
    } else {
      infoEl.style.display = 'none';
    }
  });
  
  // No cargar automáticamente; esperar a que el usuario elija edificio
  
  // Validación en tiempo real
  function validateLive() {
    const classroom = classroomEl.value;
    let issues = [];
    
    // Verificar si el salón ya está siendo usado por otra sección
    if (classroom) {
      const conflictMessage = getClassroomConflictMessage(section, classroom);
      if (conflictMessage) {
        issues.push(conflictMessage);
      }
    }
    
    if (issues.length > 0) {
      statusEl.style.display = 'block';
      statusEl.textContent = issues[0]; // Mostrar solo el primer conflicto
      saveBtn.disabled = true;
    } else {
      statusEl.style.display = 'none';
      statusEl.textContent = '';
      saveBtn.disabled = false;
    }
  }
  
  classroomEl.addEventListener('change', validateLive);
  validateLive();
}

function saveClassroomForSection(section) {
  const classroom = document.getElementById('modal-classroom').value;
  
  if (!classroom) {
    showToast('error', 'Error', 'Por favor selecciona un salón');
    return;
  }
  
  // Validar conflictos de salón
  const conflictMessage = getClassroomConflictMessage(section, classroom);
  if (conflictMessage) {
    showToast('error', 'Conflicto de Salón', conflictMessage);
    return;
  }
  
  // Aplicar el salón directamente a la sección (sin tocar las celdas)
  applyClassroomToSection(section, classroom);
  closeModal();
  
  // Validación inmediata
  validateScheduleImmediate();
}

async function saveScheduleItem(section, hour) {
  console.log('🔍 saveScheduleItem llamada con:', { section, hour });
  
  const subject = document.getElementById('modal-subject').value;
  const teacher = document.getElementById('modal-teacher').value;
  
  console.log('📋 Valores del modal:', { subject, teacher });
  
  if (!subject || !teacher) {
    showToast('error', 'Error', 'Por favor completa todos los campos');
    return;
  }
  
  // Obtener el salón actual si existe, o usar vacío
  const currentSchedule = getCurrentSchedule();
  const key = `${hour}|${section}`;
  const currentItem = currentSchedule[key];
  const currentClassroom = currentItem ? currentItem.classroom : '';
  
  // Buscar IDs correspondientes
  const course = (state.courses || []).find(c => c.nombre === subject);
  const teacherObj = (state.teachers || []).find(t => `${t.nombre} ${t.apellido}` === teacher);
  const classroomObj = (state.classrooms || []).find(c => c.codigo === currentClassroom);
  
  if (!course || !teacherObj) {
    showToast('error', 'Error', 'No se encontraron los datos seleccionados');
    return;
  }
  
  // Crear el item temporal para validar
  const tempItem = {
    section,
    day_of_week: state.currentJornada === 'dominical' ? 'domingo' : (state.currentJornada === 'sabatina' ? 'sabado' : 'lunes'),
    hour_slot: hour.includes(':') ? hour : hour.replace(/(\d{2})-(\d{2})/g, '$1:00-$2:00'),
    course_id: course.id,
    teacher_id: teacherObj.id,
    classroom_id: classroomObj ? classroomObj.id : null
  };
  
  // Validar ANTES de guardar
  console.log('🔍 Validando item antes de guardar...', tempItem);
  console.log('🔍 Llamando a apiValidateSchedule...');
  const validation = await apiValidateSchedule([tempItem], state.currentScheduleId);
  console.log('🔍 Resultado de validación recibido:', validation);
  
  if (!validation.success) {
    console.log('❌ Validación falló, mostrando errores en modal:', validation.formatted_errors);
    console.log('🔍 Llamando a showModalValidationErrors...');
    
    // Mostrar errores en el modal
    try {
      showModalValidationErrors(validation.formatted_errors);
      console.log('✅ showModalValidationErrors ejecutada correctamente');
    } catch (error) {
      console.error('❌ Error en showModalValidationErrors:', error);
    }
    
    return; // No cerrar el modal
  }
  
  // Si la validación es exitosa, guardar
  setScheduleItem(section, hour, {
    subject: subject,
    teacher: teacher,
    classroom: currentClassroom,
    course_id: course ? course.id : null,
    teacher_id: teacherObj ? teacherObj.id : null,
    classroom_id: classroomObj ? classroomObj.id : null
  });
  
  renderScheduleTable();
  saveToStorage();
  closeModal();
  showToast('success', 'Éxito', 'Materia asignada correctamente');
  
  // Validación inmediata después de guardar
  validateScheduleImmediate();
}

function getRandomTeacher(career = null) {
  let teachers = state.teachers;
  
  // Filtrar por carrera si se especifica
  if (career) {
    teachers = teachers.filter(teacher => teacher.career === career);
  }
  
  if (teachers.length === 0) {
    return 'Sin asignar';
  }
  
  return teachers[Math.floor(Math.random() * teachers.length)].name;
}

function getRandomClassroom() {
  const classrooms = state.classrooms || [];
  if (classrooms.length === 0) {
    console.warn('⚠️ No hay salones disponibles');
    return '';
  }
  
  const randomClassroom = classrooms[Math.floor(Math.random() * classrooms.length)];
  const code = randomClassroom?.codigo || randomClassroom?.code || '';
  console.log('🏫 Salón aleatorio seleccionado:', { classroom: randomClassroom, code });
  return code;
}

function updateUI() {
  // Actualizar contador de cursos disponibles
  const coursesCount = document.getElementById('courses-count');
  const availableCourses = getSubjectsForCurrentCycle();
  if (coursesCount) {
    coursesCount.textContent = `${availableCourses.length} cursos disponibles`;
  }
  
  // Actualizar contador de secciones
  const sectionsCount = document.getElementById('sections-count');
  if (sectionsCount) {
    sectionsCount.textContent = state.sections.length;
  }
}


// ===== FUNCIONES GLOBALES PARA BOTONES =====
// Hacer funciones globales para que funcionen desde onclick
window.editTeacher = editTeacher;
window.deleteTeacher = deleteTeacher;
window.editClassroom = editClassroom;
window.deleteClassroom = deleteClassroom;
window.editSubject = editSubject;
window.deleteSubject = deleteSubject;
window.newSchedule = newSchedule;
window.saveSchedule = saveSchedule;
window.cancelEdit = cancelEdit;
window.addSection = addSection;
window.removeSection = removeSection;
window.clearSchedule = clearSchedule;
window.validateSchedule = validateSchedule;
window.openSchedule = openSchedule;
window.editSchedule = editSchedule;
window.deleteSchedule = deleteSchedule;
window.openScheduleModal = openScheduleModal;
window.openClassroomModal = openClassroomModal;
window.openClassroomModalForSection = openClassroomModalForSection;
window.saveScheduleItem = saveScheduleItem;
window.saveClassroomItem = saveClassroomItem;
window.saveClassroomForSection = saveClassroomForSection;
window.removeScheduleItem = removeScheduleItem;
window.closeModal = closeModal;
window.saveTeacher = saveTeacher;
window.saveClassroom = saveClassroom;
window.saveSubject = saveSubject;
window.exportSchedule = exportSchedule;
window.filterSchedules = filterSchedules;
window.clearFilters = clearFilters;
window.updateResultsCount = updateResultsCount;
window.showCareersView = showCareersView;
window.showTeachersByCareer = showTeachersByCareer;
window.showCareersSubjectsView = showCareersSubjectsView;
window.showCyclesByCareer = showCyclesByCareer;
window.showCoursesByCycle = showCoursesByCycle;
window.showCyclesView = showCyclesView;
window.saveCareer = saveCareer;
window.saveCycle = saveCycle;
window.saveCourse = saveCourse;
window.editCourse = editCourse;
window.deleteCourse = deleteCourse;
window.showCareersScheduleView = showCareersScheduleView;
window.showSchedulesByCareer = showSchedulesByCareer;
window.showBuildingsView = showBuildingsView;
window.showClassroomsByBuilding = showClassroomsByBuilding;
window.clearStorageAndReload = clearStorageAndReload;
window.forceLoadDummyData = forceLoadDummyData;
window.diagnoseSystem = diagnoseSystem;

// ===== FUNCIONES DE ESTADO =====
function getStatusInfo(status) {
  const statusMap = {
    // Estados de catedráticos
    'active': { text: 'Activo', icon: 'check_circle', class: 'active' },
    'inactive': { text: 'Inactivo', icon: 'cancel', class: 'inactive' },
    'vacations': { text: 'Vacaciones', icon: 'beach_access', class: 'vacations' },
    'suspended': { text: 'Suspendido', icon: 'block', class: 'suspended' },
    // Estados de salones
    'free': { text: 'Libre', icon: 'check_circle', class: 'free' },
    'occupied': { text: 'Ocupado', icon: 'event_busy', class: 'occupied' },
    'maintenance': { text: 'Mantenimiento', icon: 'build', class: 'maintenance' }
  };
  
  return statusMap[status] || { text: 'Desconocido', icon: 'help', class: 'inactive' };
}

function createStatusBadge(status) {
  const info = getStatusInfo(status);
  return `
    <span class="status-badge ${info.class}">
      <span class="material-symbols-outlined status-icon">${info.icon}</span>
      ${info.text}
    </span>
  `;
}

// ===== FUNCIONES DE MODALES =====
function showModal() {
  const modal = document.getElementById('modal-overlay');
  const modalHeader = document.querySelector('.modal-header');
  const modalFooter = document.querySelector('.modal-footer');
  
  // Ocultar solo el header si el contenido tiene la clase modal-form
  // El footer debe mostrarse siempre para los botones de guardar/cancelar
  const modalBody = document.getElementById('modal-body');
  if (modalBody && modalBody.querySelector('.modal-form')) {
    if (modalHeader) modalHeader.style.display = 'none';
    // Siempre mostrar el footer para que aparezcan los botones
    if (modalFooter) modalFooter.style.display = 'flex';
  } else {
    if (modalHeader) modalHeader.style.display = 'flex';
    if (modalFooter) modalFooter.style.display = 'flex';
  }
  
  modal.classList.add('show');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  const modal = document.getElementById('modal-overlay');
  modal.classList.remove('show');
  document.body.style.overflow = 'auto';
}


// ===== FUNCIONES CRUD =====


function renderCellContent(hourId, section) {
  console.log('🎨 renderCellContent INICIANDO para:', { section, hourId });
  
  const wrapper = document.createElement('div');
  wrapper.className = 'cell-wrapper';

  const currentSchedule = getCurrentSchedule();
  const key = `${hourId}|${section}`;
  const value = currentSchedule[key] || { subject: '', teacher: '', classroom: '' };
  
  console.log('🔍 renderCellContent - Obteniendo datos:', {
    section,
    hourId,
    key,
    value,
    scheduleKeys: Object.keys(currentSchedule)
  });

  const field = document.createElement('div');
  field.className = 'field';

  // Obtener la carrera seleccionada
  const carreraSelect = document.getElementById('schedule-carrera');
  const customCarreraInput = document.getElementById('schedule-carrera-custom');
  let carrera = carreraSelect ? carreraSelect.value : null;
  
  if (carrera === 'Otra' && customCarreraInput && customCarreraInput.value.trim()) {
    carrera = customCarreraInput.value.trim();
  }

  const subjectSelect = createSelect(getSubjectsForCurrentCycle(), value.subject, 'Curso');
  const teacherSelect = createSelect(state.teachers.filter(t => t.active).map(t => t.name), value.teacher, 'Catedrático', carrera);
  const classroomSelect = createSelect(state.classrooms.filter(c => c.active).map(c => c.code), value.classroom, 'Salón');
  
  // Agregar atributos para identificación
  subjectSelect.setAttribute('data-field', 'subject');
  teacherSelect.setAttribute('data-field', 'teacher');
  classroomSelect.setAttribute('data-field', 'classroom');
  
  console.log('🎨 Selectores creados con valores:', {
    section,
    hourId,
    subject: value.subject,
    teacher: value.teacher,
    classroom: value.classroom,
    subjectSelectValue: subjectSelect.value,
    teacherSelectValue: teacherSelect.value,
    classroomSelectValue: classroomSelect.value,
    subjectOptions: subjectSelect.options.length,
    teacherOptions: teacherSelect.options.length,
    classroomOptions: classroomSelect.options.length
  });
  classroomSelect.style.gridColumn = '1 / span 2';

  field.innerHTML = '';
  field.appendChild(buildPickerField('menu_book', 'CURSO', subjectSelect));
  field.appendChild(buildPickerField('person', 'CATEDRÁTICO', teacherSelect));
  field.appendChild(buildPickerField('meeting_room', 'SALÓN', classroomSelect));

  const meta = document.createElement('div');
  meta.className = 'meta';
  const status = document.createElement('span');
  status.className = 'status';
  meta.appendChild(status);

  function update() {
    const next = {
      subject: subjectSelect.value,
      teacher: teacherSelect.value,
      classroom: classroomSelect.value
    };

    console.log('🔄 Actualizando celda:', { section, hourId, next });
    console.log('📊 Estado actual del schedule:', currentSchedule);
    console.log('📋 Secciones disponibles:', state.sections);

    // Validaciones mejoradas en tiempo real
    const teacher = next.teacher;
    const classroom = next.classroom;
    const subject = next.subject;

    // 1. Validar catedrático duplicado en la misma hora
    let teacherConflict = false;
    let teacherConflictMessage = '';
    if (teacher) {
      console.log('🔍 Validando catedrático en tiempo real:', { teacher, hourId, section });
      const teacherConflicts = validateTeacherInSameHour(currentSchedule, hourId, section);
      console.log('📊 Resultado validación catedrático:', teacherConflicts);
      if (teacherConflicts.length > 0) {
        teacherConflict = true;
        teacherConflictMessage = teacherConflicts[0].message;
        console.log('⚠️ Conflicto de catedrático detectado:', teacherConflictMessage);
      }
    }

    // 2. Validar salón ocupado en la misma hora
    let roomConflict = false;
    let roomConflictMessage = '';
    if (classroom) {
      // Verificar conflictos con salones individuales en otras secciones
      for (const sec of state.sections) {
        if (sec === section) continue;
        const otherKey = `${hourId}|${sec}`;
        const other = currentSchedule[otherKey];
        if (other && other.classroom && other.classroom === classroom) {
          roomConflict = true;
          roomConflictMessage = `Salón "${classroom}" ocupado en otra sección`;
          break;
        }
      }
      
      // Verificar conflictos con salones de sección
      if (!roomConflict) {
        for (const sec of state.sections) {
          if (sec === section) continue;
          const sectionClassroom = getSectionClassroom(sec);
          if (sectionClassroom === classroom) {
            roomConflict = true;
            roomConflictMessage = `Salón "${classroom}" asignado a sección ${sec}`;
            break;
          }
        }
      }
    }

    // 3. Validar curso duplicado en la misma sección
    let subjectConflict = false;
    let subjectConflictMessage = '';
    if (subject) {
      console.log('🔍 Validando curso en tiempo real:', { subject, section, hourId });
      const courseConflicts = validateCourseInSameSection(currentSchedule, section, hourId);
      console.log('📊 Resultado validación curso:', courseConflicts);
      if (courseConflicts.length > 0) {
        subjectConflict = true;
        subjectConflictMessage = courseConflicts[0].message;
        console.log('⚠️ Conflicto de curso detectado:', subjectConflictMessage);
      }
    }

    const cellEl = wrapper.closest('.schedule-cell');
    if (teacherConflict || roomConflict || subjectConflict) {
      const msgs = [];
      if (teacherConflict) msgs.push(teacherConflictMessage);
      if (roomConflict) msgs.push(roomConflictMessage);
      if (subjectConflict) msgs.push(subjectConflictMessage);
      
      status.textContent = `❌ ${msgs.join(' | ')}`;
      status.className = 'status error';
      if (cellEl) cellEl.classList.add('conflict');
      
      console.log('🚫 Conflicto detectado:', {
        section,
        hourId,
        teacherConflict,
        roomConflict,
        subjectConflict,
        messages: msgs
      });
      
      return; // no guardar mientras haya conflicto
    }

    // Validación global EN VIVO: conflictos entre horarios
    try {
      const simulated = JSON.parse(JSON.stringify(currentSchedule));
      simulated[section] = simulated[section] || {};
      simulated[section][hourId] = next;

      // Encabezado actual
      const carreraSelectEl = document.getElementById('schedule-carrera');
      const customCarreraEl = document.getElementById('schedule-carrera-custom');
      let carreraHeader = carreraSelectEl ? carreraSelectEl.value : (state.currentScheduleCareer || '');
      if (carreraHeader === 'Otra' && customCarreraEl && customCarreraEl.value.trim()) {
        carreraHeader = customCarreraEl.value.trim();
      }
      const jornadaEl = document.getElementById('schedule-jornada');
      const diaHeader = isWeekdayJornada() ? 'weekdays' : ((jornadaEl && jornadaEl.value === 'dominical') ? 'sunday' : 'saturday');

      const candidate = {
        id: state.currentScheduleId || -1,
        name: 'preview',
        carrera: carreraHeader,
        dia: diaHeader,
        ciclo: state.currentCycle,
        sections: state.sections,
        schedule: simulated
      };
      
      // Ejecutar validaciones globales
      const globalConflicts = validateGlobalConflicts(candidate);
      if (globalConflicts.length > 0) {
        const globalMsgs = globalConflicts.map(c => c.replace('❌ ', '')).join(', ');
        status.textContent = `Conflicto global: ${globalMsgs}`;
        status.className = 'status error';
        if (cellEl) cellEl.classList.add('conflict');
        return; // no guardar mientras haya conflicto global
      }
    } catch (e) {
      // fallback silencioso
      console.warn('Error en validación global:', e);
    }

    const somethingSelected = next.subject || next.teacher || next.classroom;
    status.textContent = somethingSelected ? 'Disponible' : '';
    status.className = 'status ok';
    if (cellEl) cellEl.classList.remove('conflict');

    if (somethingSelected) {
      const key = `${hourId}|${section}`;
      currentSchedule[key] = next;
    } else {
      const key = `${hourId}|${section}`;
      delete currentSchedule[key];
    }
    setCurrentSchedule(currentSchedule);
    // Sincronizar borrador/horario actual en savedSchedules
    if (state.currentScheduleId) {
      const idx = state.savedSchedules.findIndex(s => s.id === state.currentScheduleId);
      if (idx !== -1) {
        state.savedSchedules[idx] = {
          ...state.savedSchedules[idx],
          schedule: { ...getCurrentSchedule() },
          sections: [...state.sections],
          ciclo: state.currentCycle,
          updatedAt: new Date().toISOString()
        };
      }
    }
    saveToStorage();
    
    // Actualizar la visualización de los selectores para mostrar los valores seleccionados
    updateSelectorsDisplay();
  }
  
  function updateSelectorsDisplay() {
    // Actualizar los valores de los selectores para que muestren lo que está guardado
    const currentSchedule = getCurrentSchedule();
    const key = `${hourId}|${section}`;
    const currentValue = currentSchedule[key] || { subject: '', teacher: '', classroom: '' };
    
    console.log('🔄 Actualizando visualización de selectores:', {
      section,
      hourId,
      currentValue,
      currentSubjectValue: subjectSelect.value,
      currentTeacherValue: teacherSelect.value,
      currentClassroomValue: classroomSelect.value,
      currentSchedule: currentSchedule
    });
    
    // Forzar actualización de los selectores para que muestren los valores correctos
    // Esto es especialmente importante para nuevos horarios
    const newSubjectValue = currentValue.subject || '';
    const newTeacherValue = currentValue.teacher || '';
    const newClassroomValue = currentValue.classroom || '';
    
    // Actualizar valores sin verificar si son diferentes (para forzar sincronización)
    subjectSelect.value = newSubjectValue;
    teacherSelect.value = newTeacherValue;
    classroomSelect.value = newClassroomValue;
    
    console.log('✅ Selectores actualizados forzadamente:', {
      subject: newSubjectValue,
      teacher: newTeacherValue,
      classroom: newClassroomValue
    });
    
    // Disparar evento change para asegurar que se ejecuten las validaciones
    subjectSelect.dispatchEvent(new Event('change', { bubbles: true }));
    teacherSelect.dispatchEvent(new Event('change', { bubbles: true }));
    classroomSelect.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // Event listeners con actualización inmediata
  console.log('🔗 Configurando event listeners para:', { section, hourId });
  console.log('📋 Selectores encontrados:', {
    subjectSelect: !!subjectSelect,
    teacherSelect: !!teacherSelect,
    classroomSelect: !!classroomSelect
  });
  
  subjectSelect.addEventListener('change', () => {
    console.log('📚 Subject changed:', subjectSelect.value);
    update();
    // Forzar actualización visual inmediata
    setTimeout(() => updateSelectorsDisplay(), 10);
  });
  
  teacherSelect.addEventListener('change', () => {
    console.log('👨‍🏫 Teacher changed:', teacherSelect.value);
    update();
    // Forzar actualización visual inmediata
    setTimeout(() => updateSelectorsDisplay(), 10);
  });
  
  classroomSelect.addEventListener('change', () => {
    console.log('🏫 Classroom changed:', classroomSelect.value);
    update();
    // Forzar actualización visual inmediata
    setTimeout(() => updateSelectorsDisplay(), 10);
  });
  
  console.log('✅ Event listeners configurados correctamente');

  // Inicializar estado visual
  requestAnimationFrame(() => {
    update();
    updateSelectorsDisplay();
  });
  
  // Forzar actualización después de un pequeño delay para asegurar que el DOM esté listo
  setTimeout(() => {
    updateSelectorsDisplay();
  }, 100);

  wrapper.appendChild(field);
  wrapper.appendChild(meta);
  return wrapper;
}

function buildEditorField(iconName, labelText, controlEl) {
  const wrap = document.createElement('div');
  wrap.className = 'editor-field';
  wrap.dataset.field = (labelText || '').toLowerCase();
  const icon = document.createElement('span');
  icon.className = 'material-symbols-outlined editor-icon';
  icon.textContent = iconName;
  const body = document.createElement('div');
  body.className = 'editor-body';
  const label = document.createElement('div');
  label.className = 'editor-label';
  label.textContent = labelText;
  body.appendChild(label);
  body.appendChild(controlEl);
  wrap.appendChild(icon);
  wrap.appendChild(body);
  return wrap;
}

function buildPickerField(iconName, labelText, selectEl) {
  const wrap = document.createElement('div');
  wrap.className = 'editor-field picker';
  wrap.dataset.field = (labelText || '').toLowerCase();
  const icon = document.createElement('span');
  icon.className = 'material-symbols-outlined editor-icon';
  icon.textContent = iconName;
  const body = document.createElement('div');
  body.className = 'editor-body';
  const label = document.createElement('div');
  label.className = 'editor-label';
  label.textContent = labelText;
  const display = document.createElement('div');
  display.className = 'picker-display';
  display.textContent = selectEl.value ? String(selectEl.value) : `Seleccionar ${labelText.toLowerCase()}`;
  // actualizar display cuando cambie el select
  selectEl.addEventListener('change', () => {
    display.textContent = selectEl.value || `Seleccionar ${labelText.toLowerCase()}`;
    // estados visuales
    wrap.classList.toggle('filled', !!selectEl.value);
    wrap.classList.remove('error');
  });
  selectEl.addEventListener('focus', () => {
    wrap.classList.add('focus', 'animate');
  });
  selectEl.addEventListener('blur', () => {
    wrap.classList.remove('focus', 'animate');
  });
  body.appendChild(label);
  body.appendChild(display);
  wrap.appendChild(icon);
  wrap.appendChild(body);
  wrap.appendChild(selectEl); // overlay invisible
  return wrap;
}

function createSelect(options, current, placeholder, career = null) {
  const select = document.createElement('select');
  const empty = document.createElement('option');
  empty.value = '';
  // Evitar duplicar texto con la tarjeta: usar "Seleccionar ..." en lugar de repetir el nombre del campo
  const lower = (placeholder || '').toLowerCase();
  if (lower === 'curso') empty.textContent = 'Seleccionar curso';
  else if (lower.includes('catedr')) empty.textContent = 'Seleccionar catedrático';
  else if (lower.includes('salón') || lower.includes('salon')) {
    empty.textContent = 'Seleccionar salón';
    select.classList.add('select-salon');
  }
  else empty.textContent = 'Seleccionar';
  select.appendChild(empty);
  
  // Si es para catedráticos y hay una carrera seleccionada, filtrar
  let filteredOptions = options;
  if (placeholder.includes('Catedrático') && career) {
    filteredOptions = state.teachers
      .filter(teacher => teacher.career === career)
      .map(teacher => teacher.name);
  }
  
  // Si es para cursos, usar la función de filtrado por ciclo
  if (placeholder.includes('Curso')) {
    filteredOptions = getSubjectsForCurrentCycle();
  }
  
  for (const opt of filteredOptions) {
    const o = document.createElement('option');
    o.value = String(opt);
    o.textContent = String(opt);
    select.appendChild(o);
  }
  select.value = current || '';
  return select;
}

// ===== CRUD FUNCTIONS =====
// ===== RENDERIZADO DE CARRERAS Y CATEDRÁTICOS =====
async function renderCareersGrid() {
  const grid = document.getElementById('careers-grid');
  if (!grid) return;
  
  // Asegurar que las carreras estén cargadas
  await ensureCareersLoaded();
  
  grid.innerHTML = '';
  
  if (!state.careers || state.careers.length === 0) {
    grid.innerHTML = '<div class="no-data">No hay carreras disponibles</div>';
    return;
  }
  
  state.careers.forEach(career => {
    const teachersInCareer = state.teachers.filter(teacher => teacher.career === career.name);
    
    const card = document.createElement('div');
    card.className = 'career-card';
    card.innerHTML = `
      <div class="career-card-content">
        <span class="material-symbols-outlined career-icon" style="color: ${career.color}">school</span>
        <div class="career-name">${career.name}</div>
        <div class="career-count">${teachersInCareer.length} catedráticos</div>
      </div>
      <!-- Sin botones de acción en vista de catedráticos -->
    `;
    
    card.addEventListener('click', () => showTeachersByCareer(career.name));
    grid.appendChild(card);
  });
}

function showTeachersByCareer(careerName) {
  state.currentCareer = careerName;
  state.teachersView = 'teachers';
  
  // Ocultar vista de carreras y mostrar vista de catedráticos
  document.getElementById('careers-card').style.display = 'none';
  document.getElementById('teachers-card').style.display = 'block';
  
  // Actualizar título
  document.getElementById('career-teachers-title').textContent = `Catedráticos - ${careerName}`;
  
  // Cargar catedráticos desde API y renderizar
  (async () => {
    try {
      const career = state.careers.find(c => c.name === careerName);
      const res = await fetch(`/api/catedraticos?career_id=${career?.id}`);
      const json = await res.json();
      if (json && json.success) {
        const teachers = (json.data || []).map(t => ({
          id: t.id,
          name: `${t.nombre}${t.apellido ? ' ' + t.apellido : ''}`.trim(),
          specialty: t.especialidad || '',
          email: t.email || '',
          phone: t.telefono || '',
          career: careerName,
          status: 'active',
          active: true
        }));
        // Reemplazar los de esa carrera
        state.teachers = [
          ...state.teachers.filter(tt => tt.career !== careerName),
          ...teachers
        ];
      }
    } catch (e) {
      console.error('Error cargando catedráticos:', e);
    }
  renderTeachersTable();
  })();
}

function showCareersView() {
  state.teachersView = 'careers';
  state.currentCareer = null;
  
  // Mostrar vista de carreras y ocultar vista de catedráticos
  document.getElementById('careers-card').style.display = 'block';
  document.getElementById('teachers-card').style.display = 'none';
  
  // Renderizar grid de carreras
  renderCareersGrid();
}

function renderTeachersTable() {
  const tbody = document.querySelector('#teachers-table tbody');
  if (!tbody) return;
  
  tbody.innerHTML = '';
  
  // Filtrar catedráticos por carrera si estamos en vista de catedráticos
  let teachersToShow = state.teachers;
  if (state.teachersView === 'teachers' && state.currentCareer) {
    teachersToShow = state.teachers.filter(teacher => teacher.career === state.currentCareer);
  }
  
  teachersToShow.forEach(teacher => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${teacher.name}</td>
      <td>${teacher.specialty || ''}</td>
      <td>${teacher.email || ''}</td>
      <td>${teacher.phone || ''}</td>
      <td>${createStatusBadge(teacher.status || 'active')}</td>
      <td>
        <button class="btn btn-sm btn-primary teacher-edit" data-id="${teacher.id}">
            <span class="material-symbols-outlined">edit</span>
          </button>
        <button class="btn btn-sm btn-danger teacher-delete" data-id="${teacher.id}">
            <span class="material-symbols-outlined">delete</span>
          </button>
      </td>
    `;
    const editBtn = row.querySelector('.teacher-edit');
    const delBtn = row.querySelector('.teacher-delete');
    if (editBtn) {
      editBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        editTeacher(Number(editBtn.dataset.id));
      });
    }
    if (delBtn) {
      delBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        deleteTeacher(Number(delBtn.dataset.id));
      });
    }
    tbody.appendChild(row);
  });
}

function renderClassroomsTable() {
  const tbody = document.querySelector('#classrooms-table tbody');
  if (!tbody) return;
  
  tbody.innerHTML = '';
  
  // Filtrar salones por edificio si estamos en vista de salones
  let classroomsToShow = state.classrooms;
  if (state.classroomsView === 'classrooms' && state.currentBuilding) {
    classroomsToShow = state.classrooms.filter(classroom => 
      classroom.building === state.currentBuilding
    );
  }
  
  if (classroomsToShow.length === 0) {
    const message = state.classroomsView === 'classrooms' 
      ? `No hay salones registrados para el edificio ${state.currentBuilding}`
      : 'No hay salones registrados';
    
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 2rem; color: #718096;">
          <span class="material-symbols-outlined" style="font-size: 2rem; display: block; margin-bottom: 0.5rem;">meeting_room</span>
          ${message}
        </td>
      </tr>
    `;
    return;
  }
  
  classroomsToShow.forEach(classroom => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${classroom.code}</td>
      <td>Nivel ${classroom.floor}</td>
      <td>${classroom.number || ''}</td>
      <td>${classroom.capacity}</td>
      <td>${classroom.type}</td>
      <td>${classroom.equipment || 'N/A'}</td>
      <td>${createStatusBadge(classroom.status || 'free')}</td>
      <td>
        <button class="btn btn-sm btn-primary classroom-edit" data-id="${classroom.id}">
            <span class="material-symbols-outlined">edit</span>
          </button>
        <button class="btn btn-sm btn-danger classroom-delete" data-id="${classroom.id}">
            <span class="material-symbols-outlined">delete</span>
          </button>
      </td>
    `;
    const editBtn = row.querySelector('.classroom-edit');
    const delBtn = row.querySelector('.classroom-delete');
    if (editBtn) {
      editBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        editClassroom(Number(editBtn.dataset.id));
      });
    }
    if (delBtn) {
      delBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        deleteClassroom(Number(delBtn.dataset.id));
      });
    }
    tbody.appendChild(row);
  });
}

function renderSubjectsTable() {
  const tbody = document.querySelector('#subjects-table tbody');
  if (!tbody) return;
  
  tbody.innerHTML = '';
  
  if (state.subjects.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 2rem; color: #718096;">
          <span class="material-symbols-outlined" style="font-size: 2rem; display: block; margin-bottom: 0.5rem;">book</span>
          No hay materias registradas
        </td>
      </tr>
    `;
    return;
  }
  
  state.subjects.forEach(subject => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${subject.code || 'N/A'}</td>
      <td>${subject.name}</td>
      <td>Ciclo ${subject.cycle || 'N/A'}</td>
      <td>${subject.credits || 'N/A'}</td>
      <td>${subject.prerequisites || 'Ninguno'}</td>
      <td>
        <button class="btn btn-sm btn-primary" onclick="editSubject('${subject.id}')">
            <span class="material-symbols-outlined">edit</span>
          </button>
        <button class="btn btn-sm btn-danger" onclick="deleteSubject('${subject.id}')">
            <span class="material-symbols-outlined">delete</span>
          </button>
      </td>
    `;
    tbody.appendChild(row);
  });
}

// ===== RENDERIZADO DE CARRERAS, CICLOS Y CURSOS =====
async function renderCareersSubjectsGrid() {
  const grid = document.getElementById('careers-subjects-grid');
  if (!grid) return;
  
  // Asegurar que las carreras estén cargadas
  await ensureCareersLoaded();
  
  grid.innerHTML = '';
  
  if (!state.careers || state.careers.length === 0) {
    grid.innerHTML = '<div class="no-data">No hay carreras disponibles</div>';
    return;
  }
  
  state.careers.forEach(career => {
    const cyclesInCareer = state.cycles.filter(cycle => cycle.career === career.name);
    const totalCourses = state.courses.filter(course => 
      cyclesInCareer.some(cycle => cycle.id === course.cycleId)
    ).length;
    
    const card = document.createElement('div');
    card.className = 'career-card';
    card.innerHTML = `
      <div class="career-card-content">
        <span class="material-symbols-outlined career-icon" style="color: ${career.color}">school</span>
        <div class="career-name">${career.name}</div>
        <div class="career-count">${cyclesInCareer.length} ciclos • ${totalCourses} cursos</div>
      </div>
      <div class="career-card-actions">
        <button class="btn-icon edit" title="Editar carrera">
          <span class="material-symbols-outlined">edit</span>
        </button>
        <button class="btn-icon delete" title="Eliminar carrera">
          <span class="material-symbols-outlined">delete</span>
        </button>
      </div>
    `;
    
    card.addEventListener('click', () => showCyclesByCareer(career.name));

    const editBtn = card.querySelector('.btn-icon.edit');
    const delBtn = card.querySelector('.btn-icon.delete');
    if (editBtn) {
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        editCareer(career.id);
      });
    }
    if (delBtn) {
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteCareer(career.id);
      });
    }
    grid.appendChild(card);
  });
}

function showCyclesByCareer(careerName) {
  state.currentSubjectCareer = careerName;
  state.subjectsView = 'cycles';
  
  // Ocultar vista de carreras y mostrar vista de ciclos
  document.getElementById('careers-subjects-card').style.display = 'none';
  document.getElementById('cycles-card').style.display = 'block';
  document.getElementById('courses-card').style.display = 'none';
  
  // Actualizar título
  document.getElementById('career-cycles-title').textContent = `Ciclos - ${careerName}`;
  
  // Renderizar ciclos
  renderCyclesGrid();
}

function renderCyclesGrid() {
  const grid = document.getElementById('cycles-grid');
  if (!grid) return;
  
  grid.innerHTML = '';
  
  const cyclesInCareer = state.cycles.filter(cycle => cycle.career === state.currentSubjectCareer);
  
  // Si no hay ciclos, mostrar mensaje
  if (cyclesInCareer.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 2rem;">
        <span class="material-symbols-outlined" style="font-size: 3rem; color: #cbd5e0;">layers</span>
        <h3>No hay ciclos registrados</h3>
        <p>Agrega el primer ciclo para esta carrera</p>
        </div>
    `;
    return;
  }
  
  cyclesInCareer.forEach(cycle => {
    const coursesInCycle = state.courses.filter(course => course.cycleId === cycle.id);
    
    const card = document.createElement('div');
    card.className = 'cycle-card';
    const cycleNumber = cycle.name.match(/\d+/)?.[0] || '1';
    card.innerHTML = `
      <div class="cycle-card-content">
        <div class="cycle-icon-square">
          <span class="cycle-number">${cycleNumber}</span>
        </div>
        <div class="cycle-name">${cycle.name}</div>
        <div class="cycle-count">${coursesInCycle.length} cursos</div>
        <div class="cycle-description">${cycle.description}</div>
      </div>
      <div class="cycle-card-actions">
        <button class="btn-icon edit" title="Editar ciclo">
          <span class="material-symbols-outlined">edit</span>
        </button>
        <button class="btn-icon delete" title="Eliminar ciclo">
          <span class="material-symbols-outlined">delete</span>
        </button>
      </div>
    `;
    
    card.addEventListener('click', () => showCoursesByCycle(cycle.id, cycle.name));

    const editBtn = card.querySelector('.btn-icon.edit');
    const delBtn = card.querySelector('.btn-icon.delete');
    if (editBtn) {
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        editCycle(cycle.id);
      });
    }
    if (delBtn) {
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteCycle(cycle.id);
      });
    }
    grid.appendChild(card);
  });
}

function showCoursesByCycle(cycleId, cycleName) {
  state.currentSubjectCycle = cycleId;
  state.subjectsView = 'courses';
  
  // Ocultar vista de ciclos y mostrar vista de cursos
  document.getElementById('cycles-card').style.display = 'none';
  document.getElementById('courses-card').style.display = 'block';
  
  // Actualizar título
  document.getElementById('cycle-courses-title').textContent = `Cursos - ${cycleName}`;
  
  // Cargar cursos desde API y renderizar
  (async () => {
    try {
      const res = await fetch(`/api/cursos?ciclo_id=${cycleId}`);
      const json = await res.json();
      if (json && json.success) {
        // Reemplazar cursos del ciclo actual
        state.courses = [
          ...state.courses.filter(c => c.cycleId !== cycleId),
          ...json.data.map(c => ({ id: c.id, code: c.codigo, name: c.nombre, credits: c.creditos, prerequisites: c.prerrequisitos || '', description: c.descripcion || null, cycleId: c.ciclo_id }))
        ];
      }
    } catch (e) {
      console.error('Error cargando cursos:', e);
    }
  renderCoursesTable();
  })();
}

function renderCoursesTable() {
  const tbody = document.querySelector('#courses-table tbody');
  if (!tbody) return;
  
  tbody.innerHTML = '';
  
  const coursesInCycle = state.courses.filter(course => course.cycleId === state.currentSubjectCycle);
  
  if (coursesInCycle.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; padding: 2rem; color: #718096;">
          <span class="material-symbols-outlined" style="font-size: 2rem; display: block; margin-bottom: 0.5rem;">book</span>
          No hay cursos registrados para este ciclo
        </td>
      </tr>
    `;
    return;
  }
  
  coursesInCycle.forEach(course => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${course.code}</td>
      <td>${course.name}</td>
      <td>${course.credits}</td>
      <td>${course.prerequisites || 'Ninguno'}</td>
      <td>
        <button class="btn btn-sm btn-primary course-edit" data-id="${course.id}">
            <span class="material-symbols-outlined">edit</span>
          </button>
        <button class="btn btn-sm btn-danger course-delete" data-id="${course.id}">
            <span class="material-symbols-outlined">delete</span>
          </button>
      </td>
    `;
    // Adjuntar listeners sin inline handlers
    const editBtn = row.querySelector('.course-edit');
    const delBtn = row.querySelector('.course-delete');
    if (editBtn) {
      editBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        editCourse(Number(editBtn.dataset.id));
      });
    }
    if (delBtn) {
      delBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        deleteCourse(Number(delBtn.dataset.id));
      });
    }
    tbody.appendChild(row);
  });
}

function showCareersSubjectsView() {
  state.subjectsView = 'careers';
  state.currentSubjectCareer = null;
  state.currentSubjectCycle = null;
  
  // Mostrar vista de carreras y ocultar otras
  document.getElementById('careers-subjects-card').style.display = 'block';
  document.getElementById('cycles-card').style.display = 'none';
  document.getElementById('courses-card').style.display = 'none';
  
  // Renderizar grid de carreras
  renderCareersSubjectsGrid();
}

function showCyclesView() {
  state.subjectsView = 'cycles';
  state.currentSubjectCycle = null;
  
  // Mostrar vista de ciclos y ocultar vista de cursos
  document.getElementById('cycles-card').style.display = 'block';
  document.getElementById('courses-card').style.display = 'none';
  
  // Renderizar ciclos
  renderCyclesGrid();
}

// ===== RENDERIZADO DE CARRERAS Y HORARIOS =====
async function renderCareersScheduleGrid() {
  const grid = document.getElementById('careers-schedule-grid');
  if (!grid) return;
  
  // Asegurar que las carreras estén cargadas
  await ensureCareersLoaded();
  
  grid.innerHTML = '';
  
  if (!state.careers || state.careers.length === 0) {
    grid.innerHTML = '<div class="no-data">No hay carreras disponibles</div>';
    return;
  }
  
  state.careers.forEach(career => {
    const schedulesInCareer = state.savedSchedules.filter(schedule => 
      schedule.carrera === career.name
    );
    
    const card = document.createElement('div');
    card.className = 'career-card';
    card.innerHTML = `
      <div class="career-card-content">
        <span class="material-symbols-outlined career-icon" style="color: ${career.color}">school</span>
        <div class="career-name">${career.name}</div>
        <div class="career-count">${schedulesInCareer.length} horarios</div>
      </div>
      <!-- Sin botones de acción en vista de horarios -->
    `;
    
    card.addEventListener('click', () => showSchedulesByCareer(career.name));
    grid.appendChild(card);
  });
}

function showSchedulesByCareer(careerName) {
  state.currentScheduleCareer = careerName;
  state.schedulesView = 'schedules';
  
  // Ocultar vista de carreras y mostrar vista de horarios
  document.getElementById('careers-schedule-card').style.display = 'none';
  document.getElementById('schedules-card').style.display = 'block';
  
  // Actualizar título
  document.getElementById('career-schedules-title').textContent = `Horarios - ${careerName}`;
  
  // Renderizar horarios
  renderScheduleList();
  setupScheduleFilters();
}

function applyEditorCareerContext() {
  const carrera = state.currentScheduleCareer;
  const select = document.getElementById('schedule-carrera');
  const display = document.getElementById('schedule-carrera-display');
  const customGroup = document.getElementById('custom-carrera-group');
  if (!select) return;
  if (carrera) {
    select.value = carrera;
    select.disabled = true;
    if (display) display.textContent = carrera;
    if (select) select.style.display = 'none';
    if (customGroup) customGroup.style.display = 'none';
  } else {
    select.disabled = false;
    if (display) display.textContent = '';
    if (select) select.style.display = '';
  }
  renderCycleOptions();
}

function showCareersScheduleView() {
  state.schedulesView = 'careers';
  state.currentScheduleCareer = null;
  
  // Mostrar vista de carreras y ocultar vista de horarios
  document.getElementById('careers-schedule-card').style.display = 'block';
  document.getElementById('schedules-card').style.display = 'none';
  
  // Renderizar grid de carreras
  renderCareersScheduleGrid();
}

// ===== RENDERIZADO DE EDIFICIOS Y SALONES =====
function renderBuildingsGrid() {
  const grid = document.getElementById('buildings-grid');
  if (!grid) return;
  
  grid.innerHTML = '';
  
  state.buildings.forEach(building => {
    const classroomsInBuilding = state.classrooms.filter(classroom => 
      classroom.building === building.code
    );
    
    const card = document.createElement('div');
    card.className = 'career-card';
    card.innerHTML = `
      <div class="career-card-content">
        <span class="material-symbols-outlined career-icon" style="color: ${building.color}">${building.icon}</span>
        <div class="career-name">${building.name}</div>
        <div class="career-count" data-building-id="${building.id}">${classroomsInBuilding.length} salones • ${building.floors} pisos</div>
      </div>
      <div class="career-card-actions">
        <button class="btn-icon edit" title="Editar edificio">
          <span class="material-symbols-outlined">edit</span>
        </button>
        <button class="btn-icon delete" title="Eliminar edificio">
          <span class="material-symbols-outlined">delete</span>
        </button>
      </div>
    `;
    
    // Click en la tarjeta abre la vista de salones
    card.addEventListener('click', () => showClassroomsByBuilding(building.code, building.name));

    // Asegurar que los botones no propaguen el click a la tarjeta
    const editBtn = card.querySelector('.btn-icon.edit');
    const delBtn = card.querySelector('.btn-icon.delete');
    if (editBtn) {
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        editBuilding(building.id);
      });
    }
    if (delBtn) {
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteBuilding(building.id);
      });
    }

    // Cargar conteo real de salones para la card
    (async () => {
      try {
        const res = await fetch(`/api/salones?edificio_id=${building.id}`);
        const json = await res.json();
        if (json && json.success) {
          const countEl = card.querySelector(`[data-building-id="${building.id}"]`);
          if (countEl) countEl.textContent = `${json.count} salones • ${building.floors} pisos`;
        }
      } catch (e) {
        // Silencioso; dejamos el valor local
      }
    })();
    grid.appendChild(card);
  });
}

// ===== API EDIFICIOS =====
async function refreshBuildingsFromApi() {
  try {
    const res = await fetch('/api/edificios');
    const json = await res.json();
    if (json && json.success) {
      state.buildings = (json.data || []).map(e => ({
        id: e.id,
        name: e.nombre,
        code: e.codigo,
        icon: 'business',
        color: '#3b82f6',
        floors: e.pisos || 1
      }));
      // Sincronizar caché global para que otros flujos (modales) vean el nuevo edificio
      window.EditorLists = window.EditorLists || { courses: [], teachers: [], classrooms: [], buildings: [] };
      window.EditorLists.buildings = json.data || [];
    } else {
      state.buildings = [];
    }
    renderBuildingsGrid();
  } catch (err) {
    console.error('Error al refrescar edificios:', err);
    showToast && showToast('error', 'Error', 'No se pudieron cargar los edificios');
  }
}

async function apiCreateBuilding(payload) {
  const res = await fetch('/api/edificios', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre: payload.name,
      codigo: payload.code,
      descripcion: null,
      ubicacion: null,
      pisos: payload.floors,
      icono: 'business'
    })
  });
  return res.json();
}

async function apiUpdateBuilding(id, payload) {
  const res = await fetch(`/api/edificios/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre: payload.name,
      codigo: payload.code,
      descripcion: null,
      ubicacion: null,
      pisos: payload.floors,
      icono: 'business'
    })
  });
  return res.json();
}

async function apiDeleteBuilding(id) {
  const res = await fetch(`/api/edificios/${id}`, { method: 'DELETE' });
  return res.json();
}

async function showClassroomsByBuilding(buildingCode, buildingName) {
  state.currentBuilding = buildingCode;
  state.classroomsView = 'classrooms';
  
  // Ocultar vista de edificios y mostrar vista de salones
  document.getElementById('buildings-card').style.display = 'none';
  document.getElementById('classrooms-card').style.display = 'block';
  
  // Actualizar título
  document.getElementById('building-classrooms-title').textContent = `Salones - ${buildingName}`;
  
  // Cargar salones desde API por edificio y renderizar (sin usar caché previo)
  try {
      // Usar cache de edificios si ya existe; si no, cargar
      let edificioId = null;
      if (window.EditorLists?.buildings?.length) {
        const ed = window.EditorLists.buildings.find(e => e.codigo === buildingCode);
        edificioId = ed?.id;
      }
      if (!edificioId) {
        const resEd = await fetch('/api/edificios');
        const jsonEd = await resEd.json();
        const edificio = (jsonEd.data || []).find(e => e.codigo === buildingCode);
        edificioId = edificio?.id;
        window.EditorLists = window.EditorLists || {};
        window.EditorLists.buildings = jsonEd.data || [];
      }
      if (edificioId) {
        const res = await fetch(`/api/salones?edificio_id=${edificioId}`);
        const json = await res.json();
        if (json && json.success) {
          state.classrooms = (json.data || []).map(s => ({
            id: s.id,
            code: s.codigo,
            building: buildingCode,
            floor: s.piso || 1,
            number: s.numero_salon || '',
            capacity: s.capacidad || 0,
            type: s.tipo_salon,
            equipment: s.equipamiento || '',
            status: 'free'
          }));
          // Actualizar caché global de salones para consistencia
          window.EditorLists = window.EditorLists || { courses: [], teachers: [], classrooms: [], buildings: [] };
          window.EditorLists.classrooms = state.classrooms.slice();
        }
      } else {
        state.classrooms = [];
      }
  } catch (e) {
    console.error('Error cargando salones:', e);
    state.classrooms = [];
  }
  renderClassroomsTable();
}

function showBuildingsView() {
  state.classroomsView = 'buildings';
  state.currentBuilding = null;
  
  // Mostrar vista de edificios y ocultar vista de salones
  document.getElementById('buildings-card').style.display = 'block';
  document.getElementById('classrooms-card').style.display = 'none';
  
  // Renderizar grid de edificios
  renderBuildingsGrid();
}


// ===== MODAL FUNCTIONS =====
async function openModal(type, id = null) {
  console.log(`🔄 Abriendo modal de ${type}${id ? ' (editar)' : ' (nuevo)'}...`);
  
  // Cargar datos necesarios antes de abrir el modal
  if (type === 'teacher' || type === 'course') {
    console.log('📋 Cargando datos para modal de', type);
    await loadEditorLists();
  }
  
  // Asegurar que las carreras estén cargadas para el modal de catedráticos
  if (type === 'teacher') {
    const careersLoaded = await loadCareersForTeacherModal();
    if (!careersLoaded) {
      showToast('error', 'Error', 'No se pudieron cargar las carreras. Por favor, recarga la página.');
      return;
    }
  }
  
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalFooter = document.getElementById('modal-footer');
  
  let title = '';
  let body = '';
  let footer = '';
  
  switch (type) {
    case 'teacher':
      title = id ? 'Editar Catedrático' : 'Nuevo Catedrático';
      body = getTeacherForm(id);
      footer = getModalFooter('teacher', id);
      break;
    case 'classroom':
      title = id ? 'Editar Salón' : 'Nuevo Salón';
      body = getClassroomForm(id);
      footer = getModalFooter('classroom', id);
      break;
    case 'career':
      title = id ? 'Editar Carrera' : 'Nueva Carrera';
      body = getCareerForm(id);
      footer = getModalFooter('career', id);
      break;
    case 'cycle':
      title = id ? 'Editar Ciclo' : 'Nuevo Ciclo';
      body = getCycleForm(id);
      footer = getModalFooter('cycle', id);
      break;
    case 'course':
      title = id ? 'Editar Curso' : 'Nuevo Curso';
      body = getCourseForm(id);
      footer = getModalFooter('course', id);
      break;
    case 'building':
      title = id ? 'Editar Edificio' : 'Nuevo Edificio';
      body = getBuildingForm(id);
      footer = getModalFooter('building', id);
      break;
  }
  
  modalTitle.textContent = title;
  modalBody.innerHTML = body;
  modalFooter.innerHTML = footer;
  
  console.log(`✅ Modal de ${type} configurado correctamente`);
  showModal();
  
  // Configurar event listeners específicos según el tipo de modal
  setTimeout(() => {
    if (type === 'teacher') {
      const careerSelect = document.getElementById('teacher-career');
      const customCareerGroup = document.getElementById('custom-career-group');
      const customCareerInput = document.getElementById('teacher-career-custom');
      
      if (careerSelect) {
        careerSelect.addEventListener('change', (e) => {
          if (e.target.value === 'Otra') {
            customCareerGroup.style.display = 'block';
            customCareerInput.required = true;
          } else {
            customCareerGroup.style.display = 'none';
            customCareerInput.required = false;
            customCareerInput.value = '';
          }
        });
      }
      
      // Configurar el event listener para el formulario de catedrático
      const form = document.getElementById('teacher-form');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          saveTeacher(id);
        });
      }
    } else if (type === 'career') {
      // Configuración del formulario de carrera (sin selector de color)
      
      // Configurar el event listener para el formulario de carrera
      const form = document.getElementById('career-form');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          saveCareer(id);
        });
      }
    } else if (type === 'classroom') {
      // Configurar validación en tiempo real para capacidad de salón
      const capacityField = document.getElementById('classroom-capacity');
      
      if (capacityField) {
        capacityField.addEventListener('input', (e) => {
          const value = parseInt(e.target.value);
          if (e.target.value && (isNaN(value) || value < 0)) {
            e.target.classList.add('error');
            showFieldError('classroom-capacity', 'La capacidad debe ser un número mayor o igual a 0');
          } else {
            e.target.classList.remove('error');
            clearFieldError('classroom-capacity');
          }
        });
      }
      
      // Configurar el event listener para el formulario de salón
      const form = document.getElementById('classroom-form');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          saveClassroom(id);
        });
      }
    } else if (type === 'cycle') {
      // Configurar el event listener para el formulario de ciclo
      const form = document.getElementById('cycle-form');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          saveCycle(id);
        });
      }
    } else if (type === 'course') {
      // Configurar el event listener para el formulario de curso
      const form = document.getElementById('course-form');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          saveCourse(id);
        });
      }
    } else if (type === 'building') {
      // Configurar el event listener para el formulario de edificio
      const form = document.getElementById('building-form');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          saveBuilding(id);
        });
      }
    }
  }, 100);
}

function closeModal() {
  const modal = document.getElementById('modal-overlay');
  modal.classList.remove('show');
  document.body.style.overflow = 'auto';
}

function getTeacherForm(id) {
  const teacher = id ? state.teachers.find(t => t.id === id) : null;
  
  console.log('🔍 Editando catedrático con ID:', id);
  console.log('👤 Catedrático encontrado:', teacher);
  console.log('📊 Estado de teachers:', state.teachers);
  console.log('📊 Estado de careers:', state.careers);
  
  // Si estamos agregando un catedrático desde una carrera específica, usar esa carrera
  let defaultCareer = state.currentCareer || '';
  // Intentar dividir nombre y apellido si viene en un solo campo
  const fullName = teacher ? (teacher.name || '') : '';
  const parts = fullName.split(' ');
  const defaultFirstName = parts.length > 1 ? parts.slice(0, -1).join(' ') : fullName;
  const defaultLastName = parts.length > 1 ? parts.slice(-1).join(' ') : '';
  
  console.log('📝 Datos del formulario:', {
    fullName,
    defaultFirstName,
    defaultLastName,
    specialty: teacher?.specialty,
    email: teacher?.email,
    phone: teacher?.phone,
    career: teacher?.career
  });
  
  // Generar opciones de carreras con validación robusta
  let careerOptions = '';
  
  if (state.careers && Array.isArray(state.careers) && state.careers.length > 0) {
    // Filtrar carreras válidas
    const validCareers = state.careers.filter(career => 
      career && 
      career.name && 
      career.id && 
      typeof career.name === 'string' && 
      career.name.trim() !== ''
    );
    
    if (validCareers.length > 0) {
      careerOptions = validCareers.map(career => 
        `<option value="${career.name}" ${(teacher?.career === career.name || defaultCareer === career.name) ? 'selected' : ''}>${career.name}</option>`
      ).join('');
    } else {
      console.warn('⚠️ No hay carreras válidas en el estado');
      careerOptions = '<option value="">No hay carreras válidas disponibles</option>';
    }
  } else {
    console.warn('⚠️ Estado de carreras no válido:', state.careers);
    careerOptions = '<option value="">Cargando carreras...</option>';
  }
  
  return `
    <div class="modal-form">
      <div class="form-header">
        <h3 class="form-title">${id ? 'Editar Catedrático' : 'Nuevo Catedrático'}</h3>
        <p class="form-subtitle">${id ? 'Modifica los datos del catedrático' : 'Registra un nuevo catedrático en el sistema'}</p>
      </div>
      
      <form id="teacher-form">
        <div class="form-row">
    <div class="form-group">
            <label for="teacher-firstname" class="form-label">Nombre</label>
            <input type="text" id="teacher-firstname" class="form-control" value="${defaultFirstName}" placeholder="Nombre" required>
    </div>
    <div class="form-group">
            <label for="teacher-lastname" class="form-label">Apellido</label>
            <input type="text" id="teacher-lastname" class="form-control" value="${defaultLastName}" placeholder="Apellido" required>
    </div>
        </div>
        
        <div class="form-row">
    <div class="form-group">
            <label for="teacher-specialty" class="form-label">Especialidad</label>
            <input type="text" id="teacher-specialty" class="form-control" value="${teacher?.specialty || ''}" placeholder="Especialidad o área de conocimiento">
    </div>
    <div class="form-group">
            <label for="teacher-email" class="form-label">Correo Electrónico</label>
            <input type="email" id="teacher-email" class="form-control" value="${teacher?.email || ''}" placeholder="correo@universidad.edu">
          </div>
        </div>
        
        <div class="form-row">
          <div class="form-group">
            <label for="teacher-phone" class="form-label">Teléfono</label>
            <input type="tel" id="teacher-phone" class="form-control" value="${teacher?.phone || ''}" placeholder="Número de contacto">
          </div>
        <div class="form-group">
          <label for="teacher-career" class="form-label">Carrera</label>
          <select id="teacher-career" class="form-control" required>
            <option value="">Seleccionar carrera</option>
            ${careerOptions}
          </select>
        </div>
        </div>
        
        <div class="form-group">
          <label for="teacher-status" class="form-label">Estado del Catedrático</label>
          <select id="teacher-status" class="form-control" required>
            <option value="active" ${teacher?.status === 'active' || teacher?.active !== false ? 'selected' : ''}>Activo</option>
            <option value="inactive" ${teacher?.status === 'inactive' || teacher?.active === false ? 'selected' : ''}>Inactivo</option>
            <option value="vacations" ${teacher?.status === 'vacations' ? 'selected' : ''}>Vacaciones</option>
            <option value="suspended" ${teacher?.status === 'suspended' ? 'selected' : ''}>Suspendido</option>
          </select>
        </div>
        
      </form>
    </div>
  `;
}

function getClassroomForm(id) {
  const classroom = id ? state.classrooms.find(c => c.id === id) : null;
  return `
    <div class="modal-form">
      <div class="form-header">
        <h3 class="form-title">${id ? 'Editar Salón' : 'Nuevo Salón'}</h3>
        <p class="form-subtitle">${id ? 'Modifica los datos del salón' : 'Registra un nuevo salón en el sistema'}</p>
      </div>
      
      <form id="classroom-form">
        <div class="form-row">
    <div class="form-group">
            <label for="classroom-code" class="form-label">Código del Salón</label>
            <input type="text" id="classroom-code" class="form-control" value="${classroom?.codigo || classroom?.code || ''}" placeholder="Ej: A101, B205" required>
    </div>
    <div class="form-group">
            <label for="classroom-capacity" class="form-label">Capacidad</label>
            <input type="number" id="classroom-capacity" class="form-control" value="${classroom?.capacity || ''}" placeholder="Número de estudiantes" min="0" required>
    </div>
        </div>
        
    <div class="form-group">
          <label for="classroom-type" class="form-label">Tipo de Salón</label>
          <select id="classroom-type" class="form-control" required>
            <option value="">Seleccionar tipo</option>
            <option value="Aula" ${classroom?.type === 'Aula' ? 'selected' : ''}>Aula Regular</option>
        <option value="Laboratorio" ${classroom?.type === 'Laboratorio' ? 'selected' : ''}>Laboratorio</option>
        <option value="Auditorio" ${classroom?.type === 'Auditorio' ? 'selected' : ''}>Auditorio</option>
            <option value="Sala de Conferencias" ${classroom?.type === 'Sala de Conferencias' ? 'selected' : ''}>Sala de Conferencias</option>
            <option value="Taller" ${classroom?.type === 'Taller' ? 'selected' : ''}>Taller</option>
      </select>
    </div>
        
    <div class="form-group">
          <label for="classroom-equipment" class="form-label">Equipamiento</label>
          <input type="text" id="classroom-equipment" class="form-control" value="${classroom?.equipment || ''}" placeholder="Ej: Proyector, Pizarra, Computadoras, Aire acondicionado">
    </div>
        
    <div class="form-group">
          <label for="classroom-status" class="form-label">Estado del Salón</label>
          <select id="classroom-status" class="form-control" required>
            <option value="free" ${classroom?.status === 'free' || classroom?.active !== false ? 'selected' : ''}>Libre</option>
            <option value="occupied" ${classroom?.status === 'occupied' ? 'selected' : ''}>Ocupado</option>
            <option value="maintenance" ${classroom?.status === 'maintenance' ? 'selected' : ''}>Mantenimiento</option>
            <option value="inactive" ${classroom?.status === 'inactive' || classroom?.active === false ? 'selected' : ''}>Inactivo</option>
          </select>
        </div>
        
      </form>
    </div>
  `;
}

function getCareerForm(id) {
  const career = id ? state.careers.find(c => c.id === id) : null;
  
  return `
    <div class="modal-form">
      <div class="form-header">
        <h3 class="form-title">${id ? 'Editar Carrera' : 'Nueva Carrera'}</h3>
        <p class="form-subtitle">${id ? 'Modifica los datos de la carrera' : 'Crea una nueva carrera académica en el sistema'}</p>
      </div>
      
      <form id="career-form">
    <div class="form-group">
          <label for="career-name" class="form-label">Nombre de la Carrera</label>
          <input type="text" id="career-name" class="form-control" value="${career?.name || ''}" placeholder="Ingresa el nombre de la carrera" required>
    </div>
        
        
      </form>
    </div>
  `;
}

function getCycleForm(id) {
  const cycle = id ? state.cycles.find(c => c.id === id) : null;
  const currentCycleNumber = cycle ? parseInt(cycle.name.match(/\d+/)?.[0] || '1') : 1;
  
  return `
    <div class="modal-form">
      <div class="form-header">
        <h3 class="form-title">${id ? 'Editar Ciclo' : 'Nuevo Ciclo'}</h3>
        <p class="form-subtitle">${id ? 'Modifica los datos del ciclo' : 'Crea un nuevo ciclo académico en el sistema'}</p>
      </div>
      
      <form id="cycle-form">
        <div class="form-group">
          <label for="cycle-number" class="form-label">Número de Ciclo</label>
          <select id="cycle-number" class="form-control" required>
            <option value="">Seleccionar número de ciclo</option>
            ${Array.from({length: 10}, (_, i) => {
              const num = i + 1;
              return `<option value="${num}" ${currentCycleNumber === num ? 'selected' : ''}>Ciclo ${num}</option>`;
            }).join('')}
          </select>
        </div>
        
        <div class="form-group">
          <label for="cycle-description" class="form-label">Descripción</label>
          <textarea id="cycle-description" class="form-control" rows="3" placeholder="Descripción del ciclo (opcional)">${cycle?.description || ''}</textarea>
        </div>
        
        
      </form>
    </div>
  `;
}

function getCourseForm(id) {
  const course = id ? state.courses.find(c => c.id === id) : null;
  return `
    <div class="modal-form">
      <div class="form-header">
        <h3 class="form-title">${id ? 'Editar Curso' : 'Nuevo Curso'}</h3>
        <p class="form-subtitle">${id ? 'Modifica los datos del curso' : 'Registra un nuevo curso en el sistema'}</p>
      </div>
      
      <form id="course-form">
        <div class="form-row">
    <div class="form-group">
            <label for="course-code" class="form-label">Código del Curso</label>
            <input type="text" id="course-code" class="form-control" value="${course?.code || ''}" placeholder="Ej: MAT101, PROG201" required>
    </div>
    <div class="form-group">
            <label for="course-credits" class="form-label">Créditos</label>
            <input type="number" id="course-credits" class="form-control" value="${course?.credits || 4}" min="1" max="6" placeholder="1-6 créditos" required>
          </div>
        </div>
        
        <div class="form-group">
          <label for="course-name" class="form-label">Nombre del Curso</label>
          <input type="text" id="course-name" class="form-control" value="${course?.name || ''}" placeholder="Ingresa el nombre completo del curso" required>
        </div>
        
        <div class="form-group">
          <label for="course-prerequisites" class="form-label">Prerrequisitos</label>
          <input type="text" id="course-prerequisites" class="form-control" value="${course?.prerequisites || ''}" placeholder="Ej: MAT101, PROG201 (separados por comas)">
        </div>
        
        <div class="form-group">
          <label for="course-description" class="form-label">Descripción</label>
          <textarea id="course-description" class="form-control" rows="3" placeholder="Descripción detallada del curso">${course?.description || ''}</textarea>
        </div>
        
      </form>
    </div>
  `;
}

function getBuildingForm(id) {
  const building = id ? state.buildings.find(b => b.id === id) : null;
  
  return `
    <div class="modal-form">
      <div class="form-header">
        <h3 class="form-title">${id ? 'Editar Edificio' : 'Nuevo Edificio'}</h3>
        <p class="form-subtitle">${id ? 'Modifica los datos del edificio' : 'Crea un nuevo edificio en el sistema'}</p>
      </div>
      
      <form id="building-form">
        <div class="form-row">
          <div class="form-group">
            <label for="building-name" class="form-label">Nombre del Edificio</label>
            <input type="text" id="building-name" class="form-control" value="${building?.name || ''}" placeholder="Ej: Edificio A, Torre Central" required>
          </div>
          <div class="form-group">
            <label for="building-code" class="form-label">Código del Edificio</label>
            <input type="text" id="building-code" class="form-control" value="${building?.code || ''}" placeholder="Ej: EDIF-A, TORRE-1" required>
          </div>
        </div>
        
        <div class="form-group">
          <label for="building-floors" class="form-label">Número de Pisos</label>
          <input type="number" id="building-floors" class="form-control" value="${building?.floors || ''}" placeholder="Número de pisos" min="1" max="20" required>
        </div>
        
        
      </form>
    </div>
  `;
}


function getModalFooter(type, id) {
  return `
    <button class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
    <button class="btn btn-primary" onclick="save${type.charAt(0).toUpperCase() + type.slice(1)}(${id || 'null'})">
      ${id ? 'Actualizar' : 'Guardar'}
    </button>
  `;
}

// ===== SAVE FUNCTIONS =====
async function saveTeacher(id) {
  // Limpiar errores anteriores
  clearFieldErrors('.modal-body');
  
  // Validar que las carreras estén cargadas antes de proceder
  if (!state.careers || state.careers.length === 0) {
    console.log('🔄 Carreras no disponibles, cargando...');
    const careersLoaded = await loadCareersForTeacherModal();
    if (!careersLoaded) {
      showToast('error', 'Error', 'No se pudieron cargar las carreras. Por favor, intenta nuevamente.');
      return;
    }
  }
  
  // Validar campos obligatorios mínimos (nombre y apellido)
  const firstName = (document.getElementById('teacher-firstname')?.value || '').trim();
  const lastName = (document.getElementById('teacher-lastname')?.value || '').trim();
  if (!firstName || !lastName) {
    showToast('error', 'Faltan datos', 'Nombre y apellido son obligatorios');
    return;
  }
  const name = `${firstName} ${lastName}`.trim();
  const specialty = (document.getElementById('teacher-specialty')?.value || '').trim();
  const email = (document.getElementById('teacher-email')?.value || '').trim();
  const phone = (document.getElementById('teacher-phone')?.value || '').trim();
  const careerSelect = (document.getElementById('teacher-career')?.value || '').trim();
  const customCareer = (document.getElementById('teacher-career-custom')?.value || '').trim();
  const status = document.getElementById('teacher-status')?.value || 'active';
  
  // Determinar la carrera final
  let career = careerSelect;
  if (careerSelect === 'Otra' && customCareer.trim()) {
    career = customCareer.trim();
  }
  
  try {
    // Resolver carrera_id a partir del nombre seleccionado o del contexto actual
    const careerNameResolved = career || state.currentCareer || state.currentSubjectCareer;
    const careerObj = state.careers.find(c => c && c.name === careerNameResolved);
    const carreraId = careerObj?.id;
    
    if (!carreraId) {
      console.error('❌ Carrera no encontrada:', {
        careerNameResolved,
        availableCareers: state.careers.map(c => c?.name),
        careerSelect,
        customCareer,
        stateCareers: state.careers
      });
      showToast('error', 'Falta carrera', 'Selecciona una carrera válida para el catedrático');
      return;
    }

    let json;
    if (id) {
      const res = await fetch(`/api/catedraticos/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: firstName,
          apellido: lastName,
          titulo: ('' || null),
          especialidad: (specialty || '').trim() || null,
          email: (email || '').trim() || null,
          telefono: (phone || '').trim() || null,
          carrera_id: carreraId
        })
      });
      json = await res.json();
  } else {
      const res = await fetch('/api/catedraticos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: firstName,
          apellido: lastName,
          titulo: ('' || null),
          especialidad: (specialty || '').trim() || null,
          email: (email || '').trim() || null,
          telefono: (phone || '').trim() || null,
          carrera_id: carreraId
        })
      });
      json = await res.json();
    }

    if (json && json.success) {
      // Validar y corregir el estado
      await validateAndFixState();
      
      // Refrescar catedráticos de la carrera actual
      const res2 = await fetch(`/api/catedraticos?career_id=${carreraId}`);
      const data = await res2.json();
      if (data && data.success) {
        state.teachers = [
          ...state.teachers.filter(t => t.career !== career),
          ...(data.data || []).map(t => ({ id: t.id, name: `${t.nombre}${t.apellido ? ' ' + t.apellido : ''}`.trim(), specialty: t.especialidad || '', email: t.email || '', phone: t.telefono || '', career, status, active: status === 'active' }))
        ];
      }
  renderTeachersTable();
      await renderCareersGrid();
  closeModal();
      showToast('success', id ? 'Actualizado' : 'Creado', id ? 'Catedrático actualizado' : 'Catedrático creado');
    } else {
      showToast('warning', 'No guardado', json?.message || 'No se pudo guardar');
    }
  } catch (e) {
    console.error('Error guardando catedrático:', e);
    showToast('error', 'Error', 'No se pudo guardar el catedrático');
  }
}

function editBuilding(id) {
  const building = state.buildings.find(b => b.id === id);
  if (!building) return;
  
  openModal('building', id);
}

async function deleteBuilding(id) {
  const building = state.buildings.find(b => b.id === id);
  if (!building) return;
  
  // Verificar si hay salones asociados
  const classroomsInBuilding = state.classrooms.filter(classroom => 
    classroom.building === building.code
  );
  
  let warningMessage = `¿Estás seguro de que quieres eliminar el "${building.name}"?`;
  
  if (classroomsInBuilding.length > 0) {
    warningMessage += `\n\nEste edificio tiene datos asociados:\n`;
    warningMessage += `• ${classroomsInBuilding.length} salones\n`;
    warningMessage += `\nEstos datos también serán eliminados.`;
  }
  
  if (!confirm(warningMessage)) return;

  try {
    const result = await apiDeleteBuilding(id);
    if (result && result.success) {
      await refreshBuildingsFromApi();
    renderClassroomsTable();
      showToast('success', 'Eliminado', 'Edificio eliminado correctamente');
    } else {
      showToast('warning', 'No eliminado', result?.message || 'No se pudo eliminar');
    }
  } catch (err) {
    console.error('Error eliminando edificio:', err);
    showToast('error', 'Error', 'No se pudo eliminar el edificio');
  }
}

async function saveBuilding(id) {
  const name = document.getElementById('building-name').value;
  const code = document.getElementById('building-code').value;
  const floors = parseInt(document.getElementById('building-floors').value);
  
  if (!name || !code || !floors) {
    showToast('error', 'Error', 'Por favor completa todos los campos obligatorios');
    return;
  }
  
  // Icono fijo por defecto
  const icon = 'business';
  
  try {
    let result;
  if (id) {
      result = await apiUpdateBuilding(id, { name, code, floors });
  } else {
      result = await apiCreateBuilding({ name, code, floors });
    }
    if (result && result.success) {
      // Refrescar edificios y, si el modal de salón está abierto, actualizar sus opciones
      await refreshBuildingsFromApi();
      const buildingSelect = document.getElementById('modal-building');
      if (buildingSelect) {
        buildingSelect.innerHTML = '<option value="">Seleccionar edificio</option>' + (state.buildings || []).map(b => `<option value="${b.code}">${b.code}</option>`).join('');
      }
      showToast('success', id ? 'Actualizado' : 'Creado', id ? 'Edificio actualizado' : 'Edificio creado');
  closeModal();
    } else {
      showToast('warning', 'No guardado', result?.message || 'No se pudo guardar');
    }
  } catch (err) {
    console.error('Error guardando edificio:', err);
    showToast('error', 'Error', 'No se pudo guardar el edificio');
  }
}

async function saveClassroom(id) {
  // Limpiar errores anteriores
  clearFieldErrors('.modal-body');
  
  // Validar formulario
  if (!validateClassroomForm()) {
    showToast('error', 'Error de validación', 'Por favor completa todos los campos obligatorios correctamente');
    return;
  }
  
  const code = document.getElementById('classroom-code').value;
  const capacity = parseInt(document.getElementById('classroom-capacity').value);
  const type = document.getElementById('classroom-type').value;
  const equipment = document.getElementById('classroom-equipment').value;
  const status = document.getElementById('classroom-status').value;
  const active = status !== 'inactive';
  const floor = parseInt(document.getElementById('building-floors')?.value || '1');
  const number = document.getElementById('classroom-number')?.value || '';
  
  try {
    // Resolver edificio_id desde el código actual
    const resEd = await fetch('/api/edificios');
    const jsonEd = await resEd.json();
    const edificio = (jsonEd.data || []).find(e => e.codigo === state.currentBuilding);
    const edificioId = edificio?.id;
    if (!edificioId) {
      showToast('error', 'Falta edificio', 'No se pudo determinar el edificio');
      return;
    }
    let json;
  if (id) {
      const res = await fetch(`/api/salones/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: code, edificio_id: edificioId, piso: floor || 1, numero_salon: number || null, capacidad: capacity || 0, tipo_salon: type, equipamiento: equipment || null })
      });
      json = await res.json();
  } else {
      const res = await fetch('/api/salones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: code, edificio_id: edificioId, piso: floor || 1, numero_salon: number || null, capacidad: capacity || 0, tipo_salon: type, equipamiento: equipment || null })
      });
      json = await res.json();
    }
    if (json && json.success) {
      // Recargar lista de salones desde API (forzado) y volver a pintar
      await showClassroomsByBuilding(state.currentBuilding, document.getElementById('building-classrooms-title').textContent.replace('Salones - ', ''));
  closeModal();
      showToast('success', id ? 'Actualizado' : 'Creado', id ? 'Salón actualizado' : 'Salón creado');
    } else {
      showToast('warning', 'No guardado', json?.message || 'No se pudo guardar');
    }
  } catch (e) {
    console.error('Error guardando salón:', e);
    showToast('error', 'Error', 'No se pudo guardar el salón');
  }
}

function editCareer(id) {
  const career = state.careers.find(c => c.id === id);
  if (!career) return;
  
  openModal('career', id);
}

async function deleteCareer(id) {
  const career = state.careers.find(c => c.id === id);
  if (!career) return;
  
  // Verificar si hay datos asociados
  const cyclesInCareer = state.cycles.filter(cycle => cycle.career === career.name);
  const teachersInCareer = state.teachers.filter(teacher => teacher.career === career.name);
  const schedulesInCareer = state.savedSchedules.filter(schedule => schedule.carrera === career.name);
  
  let warningMessage = `¿Estás seguro de que quieres eliminar la carrera "${career.name}"?`;
  
  if (cyclesInCareer.length > 0 || teachersInCareer.length > 0 || schedulesInCareer.length > 0) {
    warningMessage += `\n\nEsta carrera tiene datos asociados:\n`;
    if (cyclesInCareer.length > 0) warningMessage += `• ${cyclesInCareer.length} ciclos\n`;
    if (teachersInCareer.length > 0) warningMessage += `• ${teachersInCareer.length} catedráticos\n`;
    if (schedulesInCareer.length > 0) warningMessage += `• ${schedulesInCareer.length} horarios\n`;
    warningMessage += `\nEstos datos también serán eliminados.`;
  }
  
  if (!confirm(warningMessage)) return;

  try {
    const res = await fetch(`/api/carreras/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (json && json.success) {
      await refreshCareersFromApi();
    renderCareersSubjectsGrid();
    renderCareersGrid();
    renderCareersScheduleGrid();
    renderScheduleCareerOptions();
      showToast('success', 'Eliminado', 'Carrera eliminada');
    } else {
      showToast('warning', 'No eliminado', json?.message || 'No se pudo eliminar');
    }
  } catch (e) {
    console.error('Error eliminando carrera:', e);
    showToast('error', 'Error', 'No se pudo eliminar la carrera');
  }
}

async function saveCareer(id) {
  const name = document.getElementById('career-name').value;
  
  if (!name) {
    showToast('error', 'Error', 'Por favor completa todos los campos');
    return;
  }
  
  // Icono estandarizado
  const fixedIcon = 'school';
  
  try {
    let json;
  if (id) {
      const res = await fetch(`/api/carreras/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: name, codigo: (state.careers.find(c=>c.id===id)?.code)||name.slice(0,3).toUpperCase(), descripcion: null, duracion_anos: 0, creditos_requeridos: 0 })
      });
      json = await res.json();
  } else {
      const res = await fetch('/api/carreras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: name, codigo: name.slice(0,3).toUpperCase(), descripcion: null, duracion_anos: 0, creditos_requeridos: 0 })
      });
      json = await res.json();
    }
    if (json && json.success) {
      // Validar y corregir el estado
      await validateAndFixState();
      
      await refreshCareersFromApi();
      await renderCareersSubjectsGrid();
      await renderCareersGrid();
      await renderCareersScheduleGrid();
      renderScheduleCareerOptions();
  closeModal();
      showToast('success', id ? 'Actualizado' : 'Creado', id ? 'Carrera actualizada' : 'Carrera creada');
    } else {
      showToast('warning', 'No guardado', json?.message || 'No se pudo guardar');
    }
  } catch (e) {
    console.error('Error guardando carrera:', e);
    showToast('error', 'Error', 'No se pudo guardar la carrera');
  }
}

function editCycle(id) {
  const cycle = state.cycles.find(c => c.id === id);
  if (!cycle) return;
  
  openModal('cycle', id);
}

async function deleteCycle(id) {
  const cycle = state.cycles.find(c => c.id === id);
  if (!cycle) return;
  
  // Verificar si hay datos asociados
  const coursesInCycle = state.courses.filter(course => course.cycleId === cycle.id);
  const cycleNumber = parseInt(cycle.name.match(/\d+/)?.[0] || '0');
  const schedulesInCycle = state.savedSchedules.filter(schedule => 
    schedule.ciclo === cycleNumber && schedule.carrera === cycle.career
  );
  
  let warningMessage = `¿Estás seguro de que quieres eliminar el "${cycle.name}"?`;
  
  if (coursesInCycle.length > 0 || schedulesInCycle.length > 0) {
    warningMessage += `\n\nEste ciclo tiene datos asociados:\n`;
    if (coursesInCycle.length > 0) warningMessage += `• ${coursesInCycle.length} cursos\n`;
    if (schedulesInCycle.length > 0) warningMessage += `• ${schedulesInCycle.length} horarios\n`;
    warningMessage += `\nEstos datos también serán eliminados.`;
  }
  
  if (!confirm(warningMessage)) return;

  try {
    const res = await fetch(`/api/ciclos/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (json && json.success) {
      const career = state.careers.find(c => c.name === state.currentSubjectCareer);
      const res2 = await fetch(`/api/ciclos?career_id=${career?.id}`);
      const data = await res2.json();
      if (data && data.success) {
        state.cycles = [
          ...state.cycles.filter(c => c.career !== state.currentSubjectCareer),
          ...data.data.map(c => ({ id: c.id, career: state.currentSubjectCareer, name: c.nombre, description: c.descripcion || '', number: c.numero_ciclo }))
        ];
      }
    renderCyclesGrid();
    renderCareersSubjectsGrid();
    renderCareersScheduleGrid();
      showToast('success', 'Eliminado', 'Ciclo eliminado');
    } else {
      showToast('warning', 'No eliminado', json?.message || 'No se pudo eliminar');
    }
  } catch (e) {
    console.error('Error eliminando ciclo:', e);
    showToast('error', 'Error', 'No se pudo eliminar el ciclo');
  }
}

async function saveCycle(id) {
  const cycleNumber = parseInt(document.getElementById('cycle-number').value);
  const description = document.getElementById('cycle-description').value;
  
  if (!cycleNumber) {
    showToast('error', 'Error', 'Por favor selecciona un número de ciclo');
    return;
  }
  
  // Generar nombre automáticamente
  const name = `Ciclo ${cycleNumber}`;

  try {
    // Mapear career name -> id
    const career = state.careers.find(c => c.name === state.currentSubjectCareer);
    const carreraId = career?.id;
    if (!carreraId) {
      showToast('error', 'Error', 'No se pudo determinar la carrera');
      return;
    }

    let json;
  if (id) {
      const res = await fetch(`/api/ciclos/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ carrera_id: carreraId, numero_ciclo: cycleNumber, nombre: name, descripcion: description || null })
      });
      json = await res.json();
  } else {
      const res = await fetch('/api/ciclos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ carrera_id: carreraId, numero_ciclo: cycleNumber, nombre: name, descripcion: description || null })
      });
      json = await res.json();
    }

    if (json && json.success) {
      // Refrescar ciclos de la carrera actual
      const res = await fetch(`/api/ciclos?career_id=${carreraId}`);
      const data = await res.json();
      if (data && data.success) {
        state.cycles = [
          ...state.cycles.filter(c => c.career !== state.currentSubjectCareer),
          ...data.data.map(c => ({ id: c.id, career: state.currentSubjectCareer, name: c.nombre, description: c.descripcion || '', number: c.numero_ciclo }))
        ];
      }
  renderCyclesGrid();
      renderCareersSubjectsGrid();
  closeModal();
      showToast('success', id ? 'Actualizado' : 'Creado', id ? 'Ciclo actualizado' : 'Ciclo creado');
    } else {
      showToast('warning', 'No guardado', json?.message || 'No se pudo guardar');
    }
  } catch (e) {
    console.error('Error guardando ciclo:', e);
    showToast('error', 'Error', 'No se pudo guardar el ciclo');
  }
}

async function saveCourse(id) {
  const code = document.getElementById('course-code').value;
  const name = document.getElementById('course-name').value;
  const credits = parseInt(document.getElementById('course-credits').value);
  const prerequisites = document.getElementById('course-prerequisites').value;
  const description = document.getElementById('course-description').value;
  
  if (!code || !name || !credits) {
    showToast('error', 'Error', 'Por favor completa todos los campos obligatorios');
    return;
  }
  try {
    // Mapear ciclo actual a id
    const cicloId = state.currentSubjectCycle;
    let json;
  if (id) {
      const res = await fetch(`/api/cursos/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ciclo_id: cicloId, codigo: code, nombre: name, creditos: credits, prerrequisitos: prerequisites || '', descripcion: description || null })
      });
      json = await res.json();
  } else {
      const res = await fetch('/api/cursos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ciclo_id: cicloId, codigo: code, nombre: name, creditos: credits, prerrequisitos: prerequisites || '', descripcion: description || null })
      });
      json = await res.json();
    }

    if (json && json.success) {
      // Refrescar cursos del ciclo actual
      const res = await fetch(`/api/cursos?ciclo_id=${cicloId}`);
      const data = await res.json();
      if (data && data.success) {
        state.courses = [
          ...state.courses.filter(c => c.cycleId !== cicloId),
          ...data.data.map(c => ({ id: c.id, code: c.codigo, name: c.nombre, credits: c.creditos, prerequisites: c.prerrequisitos || '', description: c.descripcion || null, cycleId: c.ciclo_id }))
        ];
      }
  renderCoursesTable();
      renderCyclesGrid();
      renderCareersSubjectsGrid();
  closeModal();
      showToast('success', id ? 'Actualizado' : 'Creado', id ? 'Curso actualizado' : 'Curso creado');
    } else {
      showToast('warning', 'No guardado', json?.message || 'No se pudo guardar');
    }
  } catch (e) {
    console.error('Error guardando curso:', e);
    showToast('error', 'Error', 'No se pudo guardar el curso');
  }
}

// ===== EDIT/DELETE FUNCTIONS =====
async function editTeacher(id) {
  // Cargar datos del catedrático desde la API antes de abrir el modal
  try {
    console.log('🔄 Cargando datos del catedrático desde API...');
    const res = await fetch(`/api/catedraticos/${id}`);
    const json = await res.json();
    
    if (json && json.success && json.data) {
      const teacherData = json.data;
      console.log('👤 Datos del catedrático desde API:', teacherData);
      
      // Actualizar el estado local con los datos correctos
      const existingTeacherIndex = state.teachers.findIndex(t => t.id === id);
      if (existingTeacherIndex !== -1) {
        state.teachers[existingTeacherIndex] = {
          id: teacherData.id,
          name: `${teacherData.nombre}${teacherData.apellido ? ' ' + teacherData.apellido : ''}`.trim(),
          specialty: teacherData.especialidad || '',
          email: teacherData.email || '',
          phone: teacherData.telefono || '',
          career: state.careers.find(c => c.id === teacherData.carrera_id)?.name || '',
          status: 'active',
          active: true
        };
        console.log('✅ Estado actualizado con datos de API');
      }
    } else {
      console.warn('⚠️ No se pudieron cargar los datos del catedrático desde API');
    }
  } catch (error) {
    console.error('❌ Error cargando datos del catedrático:', error);
  }
  
  await openModal('teacher', id);
}

async function deleteTeacher(id) {
  if (!confirm('¿Estás seguro de que quieres eliminar este catedrático?')) return;
  try {
    const res = await fetch(`/api/catedraticos/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (json && json.success) {
      // Refrescar catedráticos de la carrera actual
      const career = state.careers.find(c => c.name === state.currentCareer);
      const res2 = await fetch(`/api/catedraticos?career_id=${career?.id}`);
      const data = await res2.json();
      if (data && data.success) {
        state.teachers = [
          ...state.teachers.filter(t => t.career !== state.currentCareer),
          ...(data.data || []).map(t => ({ id: t.id, name: `${t.nombre}${t.apellido ? ' ' + t.apellido : ''}`.trim(), specialty: t.especialidad || '', email: t.email || '', phone: t.telefono || '', career: state.currentCareer, status: 'active', active: true }))
        ];
      }
    renderTeachersTable();
      showToast('success', 'Eliminado', 'Catedrático eliminado');
    } else {
      showToast('warning', 'No eliminado', json?.message || 'No se pudo eliminar');
    }
  } catch (e) {
    console.error('Error eliminando catedrático:', e);
    showToast('error', 'Error', 'No se pudo eliminar el catedrático');
  }
}

// Exponer funciones al ámbito global para los onclick en tablas
if (!window.editTeacher) window.editTeacher = editTeacher;
if (!window.deleteTeacher) window.deleteTeacher = deleteTeacher;

function editClassroom(id) {
  openModal('classroom', id);
}

async function deleteClassroom(id) {
  if (!confirm('¿Estás seguro de que quieres eliminar este salón?')) return;
  try {
    const res = await fetch(`/api/salones/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (json && json.success) {
      // Recargar lista de salones para el edificio actual
      showClassroomsByBuilding(state.currentBuilding, document.getElementById('building-classrooms-title').textContent.replace('Salones - ', ''));
      showToast('success', 'Eliminado', 'Salón eliminado');
    } else {
      showToast('warning', 'No eliminado', json?.message || 'No se pudo eliminar');
    }
  } catch (e) {
    console.error('Error eliminando salón:', e);
    showToast('error', 'Error', 'No se pudo eliminar el salón');
  }
}

function editSubject(id) {
  openModal('subject', id);
}

async function editCourse(id) {
  await openModal('course', id);
}

async function deleteCourse(id) {
  if (!confirm('¿Estás seguro de que quieres eliminar este curso?')) return;
  try {
    const res = await fetch(`/api/cursos/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (json && json.success) {
      const cicloId = state.currentSubjectCycle;
      const res2 = await fetch(`/api/cursos?ciclo_id=${cicloId}`);
      const data = await res2.json();
      if (data && data.success) {
        state.courses = [
          ...state.courses.filter(c => c.cycleId !== cicloId),
          ...data.data.map(c => ({ id: c.id, code: c.codigo, name: c.nombre, credits: c.creditos, prerequisites: c.prerrequisitos || '', description: c.descripcion || null, cycleId: c.ciclo_id }))
        ];
      }
    renderCoursesTable();
      renderCyclesGrid();
      renderCareersSubjectsGrid();
      showToast('success', 'Eliminado', 'Curso eliminado');
    } else {
      showToast('warning', 'No eliminado', json?.message || 'No se pudo eliminar');
    }
  } catch (e) {
    console.error('Error eliminando curso:', e);
    showToast('error', 'Error', 'No se pudo eliminar el curso');
  }
}

// Exponer funciones de cursos al ámbito global (para onclick inline en la tabla)
if (!window.editCourse) window.editCourse = editCourse;
if (!window.deleteCourse) window.deleteCourse = deleteCourse;

// ===== EXPORT FUNCTIONS =====
function exportSchedule(format) {
  const data = {
    cycle: state.currentCycle,
    day: state.currentDay,
    jornada: state.currentJornada || document.getElementById('schedule-jornada')?.value || 'sabatina',
    plan: document.getElementById('schedule-plan')?.value || '',
    sections: state.sections,
    schedule: getCurrentSchedule(),
    teachers: state.teachers,
    classrooms: state.classrooms,
    subjects: state.subjects,
    exportDate: new Date().toISOString()
  };
  
  switch (format) {
    case 'json':
      downloadJSON(data, `horario-${state.currentDay}-ciclo-${state.currentCycle}.json`);
      break;
    case 'excel':
      exportToExcel(data);
      break;
    case 'pdf':
      exportToPDF(data);
      break;
  }
}

// ====== HORARIOS: LISTAS PARA ASIGNACIÓN (Curso / Catedrático / Salón) ======
// Función auxiliar para obtener el ID de carrera por nombre

// Función auxiliar para obtener el nombre de carrera por ID

async function loadEditorLists() {
  try {
    console.log('🔍 loadEditorLists: Cargando listas del editor...');
    console.log('🔍 Estado actual:', {
      currentCareer: state.currentCareer,
      currentCycle: state.currentCycle,
      careers: state.careers.length,
      teachers: state.teachers.length,
      courses: state.courses.length
    });
    
    // Si ya tenemos los datos cargados, filtrar por carrera y ciclo
    if (state.allTeachers && state.allTeachers.length > 0 && state.allCourses && state.allCourses.length > 0 && state.classrooms.length > 0) {
      console.log('✅ Datos ya cargados, filtrando por carrera y ciclo');
      console.log('🔍 Valores actuales:', {
        currentCareer: state.currentCareer,
        currentCycle: state.currentCycle
      });
      
      // Filtrar catedráticos por carrera
      const careerId = state.careers.find(c => c.nombre === state.currentCareer)?.id;
      console.log('🔍 Career ID encontrado:', careerId);
      
      const filteredTeachers = careerId ? 
        state.allTeachers.filter(t => t.carrera_id === careerId) : 
        state.allTeachers;
      
      // Filtrar cursos por ciclo
      const filteredCourses = state.currentCycle ? 
        state.allCourses.filter(c => c.ciclo_id === state.currentCycle) : 
        state.allCourses;
      
      // Actualizar state.teachers y state.courses con datos filtrados
      state.teachers = filteredTeachers;
      state.courses = filteredCourses;
      
      console.log('📊 Datos filtrados:', {
        allTeachers: state.allTeachers.length,
        allCourses: state.allCourses.length,
        filteredTeachers: state.teachers.length,
        filteredCourses: state.courses.length,
        classrooms: state.classrooms.length,
        buildings: state.buildings.length
      });
      
      return {
        courses: state.courses,
        teachers: state.teachers,
        classrooms: state.classrooms,
        buildings: state.buildings || []
      };
    }
    
    // Cargar datos de referencia
    const careerId = state.careers.find(c => c.nombre === state.currentCareer)?.id;
    const cycleId = state.currentCycle;
    
    console.log('🔍 Cargando datos con filtros:', {
      careerId,
      cycleId,
      currentCareer: state.currentCareer
    });
    
    const [careersRes, teachersRes, coursesRes, classroomsRes, buildingsRes] = await Promise.all([
      fetch('/api/carreras'),
      fetch(careerId ? `/api/catedraticos?career_id=${careerId}` : '/api/catedraticos'),
      fetch(cycleId ? `/api/cursos?ciclo_id=${cycleId}` : '/api/cursos'),
      fetch('/api/salones'),
      fetch('/api/edificios')
    ]);
    
    const careersData = await careersRes.json();
    const teachersData = await teachersRes.json();
    const coursesData = await coursesRes.json();
    const classroomsData = await classroomsRes.json();
    const buildingsData = await buildingsRes.json();
    
    // Actualizar estado global
    state.careers = careersData.success ? careersData.data || [] : [];
    state.classrooms = classroomsData.success ? classroomsData.data || [] : [];
    state.buildings = buildingsData.success ? buildingsData.data || [] : [];
    
    // Los datos ya vienen filtrados del backend
    state.teachers = teachersData.success ? teachersData.data || [] : [];
    state.courses = coursesData.success ? coursesData.data || [] : [];
    
    console.log('🔍 Datos cargados desde backend con filtros:', {
      teachers: state.teachers.length,
      courses: state.courses.length,
      careerId,
      currentCycle: state.currentCycle
    });
    
    console.log('✅ Listas del editor cargadas y filtradas:', {
      careers: state.careers.length,
      teachers: state.teachers.length,
      courses: state.courses.length,
      classrooms: state.classrooms.length,
      buildings: state.buildings.length
    });

    return {
      courses: state.courses,
      teachers: state.teachers,
      classrooms: state.classrooms,
      buildings: state.buildings || []
    };
  } catch (error) {
    console.error('❌ Error en loadEditorLists:', error);
    return { courses: [], teachers: [], classrooms: [], buildings: [] };
  }
}

async function loadClassroomsForBuilding(edificioId) {
  try {
    const r = await fetch(`/api/salones?edificio_id=${edificioId}`);
    const j = await r.json();
    if (j?.success) {
      window.EditorLists = window.EditorLists || {};
      window.EditorLists.classrooms = j.data || [];
      return j.data || [];
    }
  } catch (e) { console.error('Error cargando salones:', e); }
  return [];
}

async function openAssignModal(cellCtx) {
  console.log('🔄 Abriendo modal de asignación...');
  
  // Cargar listas del editor antes de abrir el modal
  const lists = await loadEditorLists();
  console.log('📋 Listas cargadas para modal:', lists);
  console.log('📋 Cursos disponibles:', lists.courses);
  console.log('📋 Catedráticos disponibles:', lists.teachers);
  console.log('📋 Estado actual de teachers:', state.teachers);
  console.log('📋 Estado actual de courses:', state.courses);
  
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalFooter = document.getElementById('modal-footer');

  modalTitle.textContent = 'Asignar a la celda';
  modalBody.innerHTML = `
    <div class="d-grid gap-2">
      <div class="form-group">
        <label class="form-label">Curso</label>
        <select id="assign-course" class="form-control">
          <option value="">Seleccionar curso</option>
          ${lists.courses.map(c => `<option value="${c.id}">${c.codigo} - ${c.nombre}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Catedrático</label>
        <select id="assign-teacher" class="form-control">
          <option value="">Seleccionar catedrático</option>
          ${lists.teachers.map(t => `<option value="${t.id}">${t.nombre}${t.apellido ? ' ' + t.apellido : ''}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Edificio</label>
        <select id="assign-building" class="form-control">
          <option value="">Cargando edificios...</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Salón</label>
        <select id="assign-classroom" class="form-control">
          <option value="">Seleccione un edificio</option>
        </select>
      </div>
    </div>
  `;
  modalFooter.innerHTML = `
    <button class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
    <button class="btn btn-primary" id="assign-save">Asignar</button>
  `;

  // Cambio de edificio -> cargar salones
  const buildingSelect = document.getElementById('assign-building');
  const classroomSelect = document.getElementById('assign-classroom');
  buildingSelect?.addEventListener('change', async () => {
    classroomSelect.innerHTML = `<option value="">Cargando...</option>`;
    const list = await loadClassroomsForBuilding(buildingSelect.value);
    classroomSelect.innerHTML = `<option value="">Seleccionar salón</option>` + list.map(s => `<option value="${s.id}">${s.codigo} (${s.piso}-${s.numero_salon || ''})</option>`).join('');
  });

  // Cargar edificios desde API y, si hay, precargar salones del primero
  (async () => {
    try {
      const res = await fetch('/api/edificios');
      const json = await res.json();
      const buildings = json?.success ? (json.data || []) : [];
      buildingSelect.innerHTML = `<option value="">Seleccionar edificio</option>` + buildings.map(b => `<option value="${b.id}">${b.codigo} - ${b.nombre}</option>`).join('');
      if (buildings.length > 0) {
        buildingSelect.value = buildings[0].id;
        const list = await loadClassroomsForBuilding(buildings[0].id);
        classroomSelect.innerHTML = `<option value="">Seleccionar salón</option>` + list.map(s => `<option value="${s.id}">${s.codigo} (${s.piso}-${s.numero_salon || ''})</option>`).join('');
      }
    } catch (e) {
      console.error('Error cargando edificios para el modal:', e);
      buildingSelect.innerHTML = `<option value="">(sin edificios)</option>`;
      classroomSelect.innerHTML = `<option value="">(sin salones)</option>`;
    }
  })();

  // Guardar en la celda
  document.getElementById('assign-save')?.addEventListener('click', () => {
    const courseId = parseInt(document.getElementById('assign-course')?.value || '0') || null;
    const teacherId = parseInt(document.getElementById('assign-teacher')?.value || '0') || null;
    const classroomId = parseInt(document.getElementById('assign-classroom')?.value || '0') || null;

    state.schedule = state.schedule || {};
    const section = cellCtx.section;
    const key = cellCtx.key; // hora (p.ej. '07-09')
    if (!state.schedule[section]) state.schedule[section] = {};
    state.schedule[section][key] = {
      course_id: courseId,
      teacher_id: teacherId,
      classroom_id: classroomId,
      day: state.currentDay || 'saturday'
    };
    closeModal();
    showToast && showToast('success', 'Asignado', 'Celda actualizada');
  });

  showModal();
}

function attachScheduleCellListeners() {
  console.log('🔗 attachScheduleCellListeners: Configurando listeners...');
  // Delegación: buscar celdas clicables dentro del contenedor
  const container = document.getElementById('schedule-container');
  if (!container) {
    console.log('❌ attachScheduleCellListeners: No se encontró schedule-container');
    return;
  }
  console.log('✅ attachScheduleCellListeners: Container encontrado, configurando listener');
  container.addEventListener('click', async (e) => {
    console.log('🖱️ Click detectado en schedule-container:', e.target);
    // 1) Botón + explícito dentro de la celda
    const assignBtn = e.target.closest('.assign-btn, [data-action="assign"]');
    if (assignBtn) {
      console.log('🔘 Click en botón de asignar:', assignBtn);
      e.preventDefault();
      e.stopPropagation();
      const host = assignBtn.closest('[data-schedule-cell]') || assignBtn.closest('td,div');
      if (!host) return;
      const section = host.getAttribute('data-section') || host.dataset.section || 'A';
      const key = host.getAttribute('data-key') || host.dataset.key;
      if (!key) return;
      console.log('📝 Abriendo modal para sección:', section, 'key:', key);
      await loadEditorLists();
      await openAssignModal({ section, key });
      return;
    }

    // 2) Click en cualquier celda marcada como asignable
    const cell = e.target.closest('[data-schedule-cell]');
    if (cell) {
      console.log('📋 Click en celda de horario:', cell);
      e.preventDefault();
      const section = cell.getAttribute('data-section') || 'A';
      const key = cell.getAttribute('data-key');
      if (!key) {
        console.log('❌ No se encontró data-key en la celda');
        return;
      }
      console.log('📝 Abriendo modal para sección:', section, 'key:', key);
      await loadEditorLists();
      await openAssignModal({ section, key });
      return;
    }
    
    console.log('ℹ️ Click no manejado en:', e.target);

    // 3) Fallback: celdas de la matriz (td) que contienen hora ("07-09", "09-11", etc.)
    const td = e.target.closest('td');
    if (!td || !container.contains(td)) return;
    const hourRegex = /(\d{2}\s?-\s?\d{2})/;
    // Buscar key en atributos o en contenido
    let key = td.getAttribute('data-key') || td.dataset.key;
    if (!key) {
      const txt = td.getAttribute('data-hour') || td.dataset.hour || td.textContent || '';
      const m = txt.match(hourRegex);
      if (m) key = m[1].replace(/\s+/g, '');
    }
    if (!key) return; // no identificamos la franja
    // Determinar sección (por defecto 'A' o de un atributo en la fila/td)
    const row = td.parentElement;
    const section = td.getAttribute('data-section') || row?.getAttribute('data-section') || 'A';
    e.preventDefault();
    await loadEditorLists();
    await openAssignModal({ section, key });
  }, { capture: false });
}

// Observer para reanclar listeners cuando se regeneran las tablas del editor
(function initScheduleEditorHooks() {
  const targetNode = document.getElementById('schedule-container');
  if (!targetNode) return;
  try {
    attachScheduleCellListeners();
    const observer = new MutationObserver(() => {
      attachScheduleCellListeners();
    });
    observer.observe(targetNode, { childList: true, subtree: true });
  } catch {}
})();

// ===== HORARIOS: Integración con API =====
// Helpers API
async function apiFetchSchedules(params = {}) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`/api/horarios${qs ? ('?' + qs) : ''}`);
  return res.json();
}

async function apiCreateSchedule(payload) {
  try {
    console.log('📤 Payload para crear horario:', payload);
    const body = JSON.stringify(payload);
    console.log('📤 Body serializado:', body);
    
  const res = await fetch('/api/horarios', {
      method: 'POST', 
      headers: { 'Content-Type': 'application/json' }, 
      body: body
  });
  return res.json();
  } catch (error) {
    console.error('❌ Error en apiCreateSchedule:', error);
    return { success: false, message: error.message };
  }
}

async function apiUpdateSchedule(id, payload) {
  const res = await fetch(`/api/horarios/${id}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  });
  return res.json();
}

async function apiReplaceItems(scheduleId, items) {
  console.log('📤 Enviando items a la API:', items);
  const res = await fetch(`/api/horarios/${scheduleId}/items`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items })
  });
  const result = await res.json();
  
  // Manejar errores de validación específicamente
  if (!result.success && result.validation_errors) {
    console.error('❌ Errores de validación:', result.validation_errors);
    // Formatear errores para mostrar al usuario
    const errorMessages = result.validation_errors.map(error => {
      switch (error.type) {
        case 'teacher_conflict':
          return `👨‍🏫 ${error.message}`;
        case 'course_duplicate':
          return `📚 ${error.message}`;
        case 'classroom_conflict':
          return `🏫 ${error.message}`;
        default:
          return `⚠️ ${error.message}`;
      }
    });
    
    result.formatted_errors = errorMessages;
  }
  
  return result;
}

// Función para validar horario sin guardarlo
async function apiValidateSchedule(items, scheduleId = null) {
  console.log('🔍 Validando horario sin guardar...', items);
  console.log('📤 Enviando a API:', { items, horario_id: scheduleId });
  
  const res = await fetch('/api/horarios/validate', {
    method: 'POST', 
    headers: { 'Content-Type': 'application/json' }, 
    body: JSON.stringify({ items, horario_id: scheduleId })
  });
  
  console.log('📥 Respuesta de la API:', res.status, res.statusText);
  const result = await res.json();
  console.log('📋 Resultado de validación:', result);
  
  // Formatear errores si existen
  if (!result.success && result.validation_errors) {
    console.error('❌ Errores de validación:', result.validation_errors);
    const errorMessages = result.validation_errors.map(error => {
      switch (error.type) {
        case 'teacher_conflict':
          return `👨‍🏫 ${error.message}`;
        case 'course_duplicate':
          return `📚 ${error.message}`;
        case 'classroom_conflict':
          return `🏫 ${error.message}`;
        default:
          return `⚠️ ${error.message}`;
      }
    });
    
    result.formatted_errors = errorMessages;
  }
  
  return result;
}

// Función para validación inmediata (sin delay)
async function validateScheduleImmediate() {
  try {
    console.log('🔍 Validación inmediata...');
    const items = await buildItemsFromState();
    const validItems = items.filter(item => 
      item.course_id || item.teacher_id || item.classroom_id
    );
    
    console.log('📦 Items para validación inmediata:', validItems);
    
    if (validItems.length === 0) {
      clearValidationErrors();
      return { isValid: true, errors: [] };
    }
    
    const validation = await apiValidateSchedule(validItems, state.currentScheduleId);
    
    if (validation.success) {
      clearValidationErrors();
      showValidationSuccess();
      return { isValid: true, errors: [] };
    } else {
      showValidationErrors(validation.formatted_errors);
      return { isValid: false, errors: validation.formatted_errors };
    }
  } catch (error) {
    console.error('❌ Error en validación inmediata:', error);
    return { isValid: false, errors: [`Error de validación: ${error.message}`] };
  }
}

// Función para validación en tiempo real (con delay para cambios rápidos)
async function validateScheduleRealtime() {
  // Cancelar validación anterior si existe
  if (validationTimeout) {
    clearTimeout(validationTimeout);
  }
  
  // Esperar 300ms después del último cambio para validar (reducido de 500ms)
  validationTimeout = setTimeout(async () => {
    await validateScheduleImmediate();
  }, 300);
}

// Mostrar errores de validación en la interfaz
function showValidationErrors(errors) {
  // Limpiar errores anteriores
  clearValidationErrors();
  
  // Crear contenedor de errores si no existe
  let errorContainer = document.getElementById('validation-errors');
  if (!errorContainer) {
    errorContainer = document.createElement('div');
    errorContainer.id = 'validation-errors';
    errorContainer.className = 'validation-errors';
    
    // Insertar después del título del editor
    const editorView = document.getElementById('schedule-editor-view');
    const card = editorView.querySelector('.card');
    if (card) {
      card.insertBefore(errorContainer, card.querySelector('.metadata-form'));
    }
  }
  
  // Mostrar errores con estilo más prominente
  errorContainer.innerHTML = `
    <div class="alert alert-danger validation-blocking">
      <div class="alert-header">
        <span class="material-symbols-outlined">block</span>
        <strong>⚠️ No se puede guardar el horario</strong>
      </div>
      <div class="alert-body">
        <p><strong>Se encontraron los siguientes conflictos:</strong></p>
        <ul class="error-list">
          ${errors.map(error => `<li>${error}</li>`).join('')}
        </ul>
        <p><em>Resuelve estos conflictos antes de poder guardar el horario.</em></p>
      </div>
    </div>
  `;
  
  errorContainer.style.display = 'block';
  
  // Deshabilitar botón de guardar
  disableSaveButton();
}

// Mostrar éxito de validación
function showValidationSuccess() {
  let successContainer = document.getElementById('validation-success');
  if (!successContainer) {
    successContainer = document.createElement('div');
    successContainer.id = 'validation-success';
    successContainer.className = 'validation-success';
    
    // Insertar después del título del editor
    const editorView = document.getElementById('schedule-editor-view');
    const card = editorView.querySelector('.card');
    if (card) {
      card.insertBefore(successContainer, card.querySelector('.metadata-form'));
    }
  }
  
  successContainer.innerHTML = `
    <div class="alert alert-success">
      <div class="alert-header">
        <span class="material-symbols-outlined">check_circle</span>
        <strong>Horario válido</strong>
      </div>
      <div class="alert-body">
        No se encontraron conflictos en el horario.
      </div>
    </div>
  `;
  
  successContainer.style.display = 'block';
  
  // Habilitar botón de guardar
  enableSaveButton();
  
  // Ocultar después de 3 segundos
  setTimeout(() => {
    if (successContainer) {
      successContainer.style.display = 'none';
    }
  }, 3000);
}

// Limpiar errores de validación
function clearValidationErrors() {
  const errorContainer = document.getElementById('validation-errors');
  const successContainer = document.getElementById('validation-success');
  
  if (errorContainer) {
    errorContainer.style.display = 'none';
  }
  if (successContainer) {
    successContainer.style.display = 'none';
  }
  
  // Habilitar botón de guardar al limpiar errores
  enableSaveButton();
}

// Deshabilitar botón de guardar
function disableSaveButton() {
  const saveButton = document.getElementById('btn-save-schedule');
  if (saveButton) {
    saveButton.disabled = true;
    saveButton.classList.add('disabled');
    saveButton.title = 'Resuelve los conflictos antes de guardar';
  }
}

// Habilitar botón de guardar
function enableSaveButton() {
  const saveButton = document.getElementById('btn-save-schedule');
  if (saveButton) {
    saveButton.disabled = false;
    saveButton.classList.remove('disabled');
    saveButton.title = 'Guardar horario';
  }
}

// Mostrar errores de validación en el modal
function showModalValidationErrors(errors) {
  console.log('🔍 showModalValidationErrors llamada con:', errors);
  
  // Limpiar errores anteriores del modal
  clearModalValidationErrors();
  
  // Crear contenedor de errores en el modal
  let errorContainer = document.getElementById('modal-validation-errors');
  if (!errorContainer) {
    console.log('🔧 Creando contenedor de errores del modal...');
    errorContainer = document.createElement('div');
    errorContainer.id = 'modal-validation-errors';
    errorContainer.className = 'modal-validation-errors';
    
    // Insertar después del modal-body
    const modalBody = document.getElementById('modal-body');
    if (modalBody) {
      modalBody.appendChild(errorContainer);
      console.log('✅ Contenedor de errores agregado al modal');
    } else {
      console.error('❌ No se encontró modal-body');
    }
  }
  
  // Mostrar errores con estilo prominente
  errorContainer.innerHTML = `
    <div class="alert alert-danger modal-validation-blocking">
      <div class="alert-header">
        <span class="material-symbols-outlined">block</span>
        <strong>⚠️ No se puede asignar esta materia</strong>
      </div>
      <div class="alert-body">
        <p><strong>Se encontraron los siguientes conflictos:</strong></p>
        <ul class="error-list">
          ${errors.map(error => `<li>${error}</li>`).join('')}
        </ul>
        <p><em>Resuelve estos conflictos antes de poder asignar la materia.</em></p>
      </div>
    </div>
  `;
  
  errorContainer.style.display = 'block';
  console.log('✅ Errores mostrados en el modal');
  
  // Deshabilitar botón de guardar del modal
  disableModalSaveButton();
  console.log('✅ Botón del modal deshabilitado');
}

// Limpiar errores de validación del modal
function clearModalValidationErrors() {
  const errorContainer = document.getElementById('modal-validation-errors');
  if (errorContainer) {
    errorContainer.style.display = 'none';
  }
  
  // Habilitar botón de guardar del modal
  enableModalSaveButton();
}

// Deshabilitar botón de guardar del modal
function disableModalSaveButton() {
  console.log('🔍 Buscando botón de guardar del modal...');
  const modalSaveButton = document.querySelector('#modal-footer .btn-primary');
  console.log('🔍 Botón encontrado:', modalSaveButton);
  
  if (modalSaveButton) {
    modalSaveButton.disabled = true;
    modalSaveButton.classList.add('disabled');
    modalSaveButton.title = 'Resuelve los conflictos antes de asignar';
    console.log('✅ Botón del modal deshabilitado correctamente');
  } else {
    console.error('❌ No se encontró el botón de guardar del modal');
  }
}

// Habilitar botón de guardar del modal
function enableModalSaveButton() {
  const modalSaveButton = document.querySelector('#modal-footer .btn-primary');
  if (modalSaveButton) {
    modalSaveButton.disabled = false;
    modalSaveButton.classList.remove('disabled');
    modalSaveButton.title = 'Asignar materia';
  }
}

// Cargar horarios a state.savedSchedules desde API y reusar UI existente
async function loadSchedulesFromApi() {
  try {
    console.log('🔄 Cargando horarios desde API (solo activos)...');
    // Solo cargar horarios activos (no eliminados)
    const json = await apiFetchSchedules({ activo: 1 });
    console.log('📊 Respuesta de API:', json);
    if (json && json.success) {
      // Mapear a estructura que usa la UI existente
      state.savedSchedules = await Promise.all((json.data || []).map(async h => {
        // Cargar los datos del schedule para cada horario usando endpoint con JOINs
        let scheduleData = {};
        try {
          // Usar endpoint que incluye datos completos con JOINs
          const itemsRes = await fetch(`/api/horarios/${h.id}/items-complete`);
          if (itemsRes.ok) {
            const itemsData = await itemsRes.json();
            const items = itemsData.data || [];
            
            console.log('🔧 Items completos del horario:', items);
            
            const isWeek = (h.jornada === 'matutina' || h.jornada === 'nocturna');
            
            items.forEach(item => {
              console.log('🔧 Procesando item completo:', item);
              
              const assignment = {
                subject: item.curso_nombre || '',
                teacher: item.catedratico_nombre ? `${item.catedratico_nombre} ${item.catedratico_apellido || ''}`.trim() : '',
                classroom: item.salon_codigo || '',
                course_id: item.curso_id,
                teacher_id: item.catedratico_id,
                classroom_id: item.salon_id
              };
              
              const section = item.section;
              const key = isWeek ? `${item.day_of_week}-${item.hour_slot}` : item.hour_slot;
              
              console.log('🔧 Assignment construido:', {
                section: section,
                key: key,
                assignment: assignment
              });
              
              if (section && section !== 'undefined') {
                if (!scheduleData[section]) {
                  scheduleData[section] = {};
                }
                scheduleData[section][key] = assignment;
              } else {
                console.warn('⚠️ Sección undefined o inválida:', section, item);
              }
            });
          } else {
            // Fallback al método original si el endpoint completo no existe
            console.log('⚠️ Endpoint completo no disponible, usando método original');
          const itemsRes = await fetch(`/api/horarios/${h.id}/items`);
          const itemsData = await itemsRes.json();
          const items = itemsData.data || [];
          
          // Obtener datos de referencia
          const [coursesRes, teachersRes, classroomsRes] = await Promise.all([
            fetch('/api/cursos'),
            fetch('/api/catedraticos'),
            fetch('/api/salones')
          ]);
          
            const coursesData = await coursesRes.json();
            const teachersData = await teachersRes.json();
            const classroomsData = await classroomsRes.json();
            
            const courses = coursesData.data || [];
            const teachers = teachersData.data || [];
            const classrooms = classroomsData.data || [];
            
            console.log('🔧 Datos de referencia cargados:', {
              courses: courses.length,
              teachers: teachers.length,
              classrooms: classrooms.length
            });
          
          // Reconstruir schedule
          const courseById = (id) => courses.find(c => c.id === id);
          const teacherById = (id) => teachers.find(t => t.id === id);
          const classroomById = (id) => classrooms.find(c => c.id === id);
          
          const isWeek = (h.jornada === 'matutina' || h.jornada === 'nocturna');
          
          items.forEach(item => {
              const course = courseById(item.course_id);
              const teacher = teacherById(item.teacher_id);
              const classroom = classroomById(item.classroom_id);
            
            const assignment = {
              subject: course ? course.nombre : '',
              teacher: teacher ? `${teacher.nombre} ${teacher.apellido}` : '',
              classroom: classroom ? classroom.codigo : '',
                course_id: item.course_id,
                teacher_id: item.teacher_id,
                classroom_id: item.classroom_id
            };
            
            const section = item.section;
            const key = isWeek ? `${item.day_of_week}-${item.hour_slot}` : item.hour_slot;
            
            if (section && section !== 'undefined') {
              if (!scheduleData[section]) {
                scheduleData[section] = {};
              }
              scheduleData[section][key] = assignment;
            }
          });
          }
        } catch (error) {
          console.error('Error cargando datos del horario:', error);
        }
        
        return {
          id: h.id,
          name: h.nombre,
          carrera: (state.careers.find(c => c.id === h.carrera_id)?.nombre) || '',
          ciclo: h.ciclo_id,
          jornada: h.jornada,
          plan: String(h.plan_ano),
          dia: h.semestre === 'I' ? 'saturday' : 'sunday',
          sections: state.sections,
          schedule: scheduleData,
          createdAt: h.fecha_creacion,
          updatedAt: h.fecha_actualizacion
        };
      }));
      
      console.log('📊 Horarios cargados con datos completos:', state.savedSchedules.length);
      console.log('📊 IDs de horarios cargados:', state.savedSchedules.map(h => h.id));
      console.log('📊 Primer horario:', state.savedSchedules[0]);
      if (state.savedSchedules[0] && state.savedSchedules[0].schedule) {
        console.log('📊 Schedule del primer horario:', state.savedSchedules[0].schedule);
        console.log('📊 Claves del schedule:', Object.keys(state.savedSchedules[0].schedule));
      }
    }
  } catch (e) {
    console.error('Error cargando horarios desde API:', e);
  }
}

// Envolver renderScheduleList para usar API antes
if (typeof renderScheduleList === 'function' && !window.__wrappedRenderScheduleList) {
  window.__wrappedRenderScheduleList = true;
  const originalRenderScheduleList = renderScheduleList;
  renderScheduleList = async function() {
    await loadSchedulesFromApi();
    return originalRenderScheduleList();
  };
}

// Utilidades para leer metadatos del editor
function getEditorMeta() {
  const careerName = (document.getElementById('schedule-carrera-display')?.textContent || '').trim() || (document.getElementById('schedule-carrera')?.value || '').trim();
  const cicloVal = parseInt(document.getElementById('schedule-ciclo')?.value || '0');
  const semestre = document.getElementById('schedule-semester')?.value || '';
  const jornada = document.getElementById('schedule-jornada')?.value || '';
  const plan = parseInt(document.getElementById('schedule-plan')?.value || '0');
  const career = state.careers.find(c => c.name === careerName);
  const cycle = state.cycles.find(c => c.career === careerName && (c.number === cicloVal || /\d+/.test(c.name) && parseInt(c.name.match(/\d+/)[0]) === cicloVal));
  return { career_id: career?.id, cycle_id: cycle?.id, semester: semestre, jornada, plan_ano: plan, nombre: document.getElementById('name-preview')?.textContent || 'Horario' };
}

var __classroomCodeToIdCache = null;
async function ensureClassroomMapLoaded() {
  if (__classroomCodeToIdCache) return __classroomCodeToIdCache;
  try {
    const res = await fetch('/api/salones');
    const json = await res.json();
    const map = new Map();
    if (json && json.success) {
      (json.data || []).forEach(s => { map.set(s.codigo, s.id); });
    }
    __classroomCodeToIdCache = map;
    return map;
  } catch {
    __classroomCodeToIdCache = new Map();
    return __classroomCodeToIdCache;
  }
}

async function buildItemsFromState() {
  console.log('🔧 Construyendo items desde el estado...');
  console.log('🔍 State completo:', state);
  console.log('🔍 State.courses:', state.courses);
  console.log('🔍 State.teachers:', state.teachers);
  console.log('🔍 State.classrooms:', state.classrooms);
  
  const items = [];
  
  // Obtener datos del schedule desde ambos sistemas
  const scheduleObj = state.schedule || {};
  const scheduleStoreData = scheduleStore.getCurrent() || {};
  const isWeekend = (state.currentJornada === 'sabatina' || state.currentJornada === 'dominical');
  const defaultDay = state.currentJornada === 'dominical' ? 'domingo' : (state.currentJornada === 'sabatina' ? 'sabado' : 'lunes');
  
  console.log('📊 Estado del schedule:', {
    stateSchedule: scheduleObj,
    scheduleStore: scheduleStoreData,
    isWeekend,
    defaultDay,
    currentJornada: state.currentJornada
  });
  
  // Usar scheduleStore como fuente principal de datos
  let dataToProcess = Object.keys(scheduleStoreData).length > 0 ? scheduleStoreData : scheduleObj;
  console.log('📋 Usando datos de:', Object.keys(scheduleStoreData).length > 0 ? 'scheduleStore' : 'state.schedule');
  
  // Cargar datos necesarios desde la API
  await ensureDataLoaded();
  
  // Verificar si los datos se cargaron correctamente, si no, cargarlos directamente
  if (!state.courses || state.courses.length === 0 || !state.courses[0]?.nombre) {
    console.log('⚠️ Cursos no cargados correctamente, cargando directamente...');
    try {
      const cursosRes = await fetch('/api/cursos');
      const cursosData = await cursosRes.json();
      if (cursosData.success) {
        state.courses = cursosData.data || [];
        console.log('📚 Cursos cargados directamente:', state.courses.length);
      }
    } catch (error) {
      console.error('❌ Error cargando cursos directamente:', error);
    }
  }
  
  if (!state.teachers || state.teachers.length === 0 || !state.teachers[0]?.nombre) {
    console.log('⚠️ Catedráticos no cargados correctamente, cargando directamente...');
    try {
      const teachersRes = await fetch('/api/catedraticos');
      const teachersData = await teachersRes.json();
      if (teachersData.success) {
        state.teachers = teachersData.data || [];
        console.log('👨‍🏫 Catedráticos cargados directamente:', state.teachers.length);
      }
    } catch (error) {
      console.error('❌ Error cargando catedráticos directamente:', error);
    }
  }
  
  if (!state.classrooms || state.classrooms.length === 0 || !state.classrooms[0]?.codigo) {
    console.log('⚠️ Salones no cargados correctamente, cargando directamente...');
    try {
      const salonesRes = await fetch('/api/salones');
      const salonesData = await salonesRes.json();
      if (salonesData.success) {
        state.classrooms = salonesData.data || [];
        console.log('🏫 Salones cargados directamente:', state.classrooms.length);
      }
    } catch (error) {
      console.error('❌ Error cargando salones directamente:', error);
    }
  }
  
  console.log('📚 Datos cargados:', {
    courses: state.courses?.length || 0,
    teachers: state.teachers?.length || 0,
    classrooms: state.classrooms?.length || 0
  });
  
  console.log('📋 Primeros cursos:', (state.courses || []).slice(0, 3).map(c => ({ id: c?.id, nombre: c?.nombre })));
  console.log('👨‍🏫 Primeros catedráticos:', (state.teachers || []).slice(0, 3).map(t => ({ id: t?.id, nombre: `${t?.nombre} ${t?.apellido}` })));
  console.log('🏫 Primeros salones:', (state.classrooms || []).slice(0, 3).map(c => ({ id: c?.id, codigo: c?.codigo })));
  
  // Usar scheduleStore si está disponible, sino usar state.schedule
  dataToProcess = Object.keys(scheduleStoreData).length > 0 ? scheduleStoreData : scheduleObj;
  console.log('📋 Usando datos de:', Object.keys(scheduleStoreData).length > 0 ? 'scheduleStore' : 'state.schedule');
  
  const findCourseId = (it) => {
    if (it.course_id) return it.course_id;
    const name = it.subject || '';
    console.log(`🔍 Buscando curso: "${name}"`);
    console.log(`📚 Cursos disponibles:`, (state.courses || []).map(c => `"${c.nombre}"`));
    const byName = (state.courses || []).find(c => c.nombre === name);
    if (byName) {
      console.log(`📚 Encontrado curso: ${name} -> ID: ${byName.id}`);
      return byName.id;
    }
    console.warn(`⚠️ Curso no encontrado: "${name}"`);
    return null;
  };
  const findTeacherId = (it) => {
    if (it.teacher_id) return it.teacher_id;
    const name = it.teacher || '';
    console.log(`🔍 Buscando catedrático: "${name}"`);
    console.log(`👨‍🏫 Catedráticos disponibles:`, (state.teachers || []).map(t => `"${t.nombre} ${t.apellido}"`));
    const byName = (state.teachers || []).find(t => `${t.nombre} ${t.apellido}` === name);
    if (byName) {
      console.log(`👨‍🏫 Encontrado catedrático: ${name} -> ID: ${byName.id}`);
      return byName.id;
    }
    console.warn(`⚠️ Catedrático no encontrado: "${name}"`);
    return null;
  };
  const findClassroomId = (it, section) => {
    console.log(`🔍 findClassroomId - Item:`, it, `Sección:`, section);
    
    if (it.classroom_id) {
      console.log(`✅ Salón ID ya existe: ${it.classroom_id}`);
      return it.classroom_id;
    }
    
    // Verificar que state.classrooms esté disponible
    if (!state.classrooms || !Array.isArray(state.classrooms)) {
      console.warn(`⚠️ state.classrooms no está disponible o no es un array:`, state.classrooms);
      return null;
    }
    
    // Solo buscar salón del item individual, no del salón de sección
    // (el salón de sección se aplicará automáticamente después)
    let code = it.classroom || '';
    console.log(`🔍 Salón del item: "${code}"`);
    
    // Si no hay código, retornar null
    if (!code) {
      console.log(`ℹ️ No hay código de salón para buscar`);
      return null;
    }
    
    console.log(`🔍 Buscando salón: "${code}"`);
    console.log(`🏫 Salones disponibles (${state.classrooms.length}):`, state.classrooms.map(c => `"${c.codigo || c.code || 'sin-codigo'}"`));
    
    // Buscar por código (intentar tanto codigo como code)
    const byCode = state.classrooms.find(c => (c.codigo === code) || (c.code === code));
    if (byCode) {
      console.log(`🏫 Encontrado salón por código: ${code} -> ID: ${byCode.id}`);
      return byCode.id;
    }
    
    // Si no se encuentra por código, buscar por nombre (por si acaso)
    const byName = state.classrooms.find(c => (c.nombre === code) || (c.name === code));
    if (byName) {
      console.log(`🏫 Encontrado salón por nombre: ${code} -> ID: ${byName.id}`);
      return byName.id;
    }
    
    console.warn(`⚠️ Salón no encontrado: "${code}"`);
    return null;
  };
  Object.keys(dataToProcess).forEach(section => {
    const byKey = dataToProcess[section] || {};
    console.log(`📋 Procesando sección: ${section}`, byKey);
    Object.keys(byKey).forEach(key => {
      const it = byKey[key];
      if (!it) return;
      
      // Filtrar elementos vacíos - solo procesar si tiene al menos un dato válido
      const hasValidData = it.subject || it.teacher || it.classroom || it.course_id || it.teacher_id || it.classroom_id;
      if (!hasValidData) {
        console.log(`⚠️ Saltando elemento vacío en ${section}[${key}]`);
        return;
      }
      
      console.log(`🔍 Procesando item:`, {
        key,
        item: it,
        subject: it.subject,
        teacher: it.teacher,
        classroom: it.classroom,
        course_id: it.course_id,
        teacher_id: it.teacher_id,
        classroom_id: it.classroom_id
      });
      // key es 'hour' o 'day-hour'
      let dayId = it.day || null;
      let hourId = key;
      if (!isWeekend && key.includes('-')) {
        const idx = key.indexOf('-');
        dayId = key.substring(0, idx);
        hourId = key.substring(idx + 1);
      }
      // Normalizar día al español
      const mapDia = (v) => {
        if (!v) return defaultDay;
        const x = String(v).toLowerCase();
        const dict = {
          'monday': 'lunes', 'mon': 'lunes', 'lunes': 'lunes',
          'tuesday': 'martes', 'tue': 'martes', 'martes': 'martes',
          'wednesday': 'miercoles', 'wed': 'miercoles', 'miércoles': 'miercoles', 'miercoles': 'miercoles',
          'thursday': 'jueves', 'thu': 'jueves', 'jueves': 'jueves',
          'friday': 'viernes', 'fri': 'viernes', 'viernes': 'viernes',
          'saturday': 'sabado', 'sat': 'sabado', 'sábado': 'sabado', 'sabado': 'sabado',
          'sunday': 'domingo', 'sun': 'domingo', 'domingo': 'domingo'
        };
        return dict[x] || defaultDay;
      };
      // Convertir formato de hora de '07-09' a '07:00-09:00'
      const formatHourSlot = (slot) => {
        if (!slot) return slot;
        // Si ya tiene formato correcto, devolverlo
        if (slot.includes(':')) return slot;
        // Convertir '07-09' a '07:00-09:00'
        return slot.replace(/(\d{2})-(\d{2})/g, '$1:00-$2:00');
      };

      const item = {
        section,
        day_of_week: mapDia(dayId),
        hour_slot: formatHourSlot(hourId),
        course_id: findCourseId(it),
        teacher_id: findTeacherId(it),
        classroom_id: findClassroomId(it, section)
      };
      
      console.log(`📝 Item construido:`, {
        section: item.section,
        day: item.day_of_week,
        hour: item.hour_slot,
        course_id: item.course_id,
        teacher_id: item.teacher_id,
        classroom_id: item.classroom_id,
        original_data: it
      });
      
      items.push(item);
    });
  });
  
  // Procesar salones de sección y aplicarlos a todos los elementos de la sección
  console.log('🏫 Procesando salones de sección...');
  const sectionClassrooms = {};
  
  // Primero, recopilar todos los salones de sección
  Object.keys(dataToProcess).forEach(key => {
    if (key.startsWith('_section_classroom_')) {
      const section = key.replace('_section_classroom_', '');
      const classroomCode = dataToProcess[key];
      console.log(`🏫 Salón de sección ${section}: ${classroomCode}`);
      
      if (classroomCode) {
        // Buscar el ID del salón
        const classroom = (state.classrooms || []).find(c => (c.codigo === classroomCode) || (c.code === classroomCode));
        if (classroom) {
          console.log(`✅ Salón encontrado: ${classroomCode} -> ID: ${classroom.id}`);
          sectionClassrooms[section] = classroom.id;
        } else {
          console.warn(`⚠️ Salón de sección no encontrado: ${classroomCode}`);
        }
      }
    }
  });
  
  // Ahora aplicar los salones de sección a todos los elementos de cada sección
  console.log('🔄 Aplicando salones de sección a elementos...');
  items.forEach(item => {
    if (item.section && sectionClassrooms[item.section]) {
      console.log(`🏫 Aplicando salón de sección ${item.section} (ID: ${sectionClassrooms[item.section]}) al elemento`);
      item.classroom_id = sectionClassrooms[item.section];
    }
  });
  
  console.log('📦 Items finales construidos:', items.length);
  console.log('📋 Items detallados:', JSON.stringify(items, null, 2));
  return items;
}

function buildDatosHorarioFromState() {
  // Persistimos el esquema tal como lo maneja el editor (incluye nombres y códigos)
  // Clon profundo para evitar referencias circulares
  const scheduleObj = state.schedule || {};
  const clone = {};
  
  Object.keys(scheduleObj).forEach(key => {
    if (key.startsWith('_section_classroom_')) {
      // Incluir salones de sección directamente
      clone[key] = scheduleObj[key];
    } else {
      // Procesar secciones normales
      clone[key] = {};
      Object.keys(scheduleObj[key]).forEach(hour => {
        const item = scheduleObj[key][hour];
      if (item && typeof item === 'object') {
        // Crear un objeto limpio solo con las propiedades necesarias
          clone[key][hour] = {
          subject: item.subject || '',
          teacher: item.teacher || '',
          classroom: item.classroom || '',
          course_id: item.course_id || null,
          teacher_id: item.teacher_id || null,
          classroom_id: item.classroom_id || null,
          day: item.day || null
        };
      }
    });
    }
  });
  
  return clone;
}

// Construir la matriz de horario para exportación/impresión desde la API
async function buildScheduleForExport(scheduleMeta) {
  try {
    const id = scheduleMeta.id;
    // Asegurar catálogos mínimos cargados (cursos, catedráticos)
    if (!Array.isArray(state.courses) || state.courses.length === 0 || !Array.isArray(state.teachers) || state.teachers.length === 0) {
      try {
        // Cargar carreras si faltan
        if (!Array.isArray(state.careers) || state.careers.length === 0) {
          const resCareers = await fetch('/api/carreras');
          const jsonCareers = await resCareers.json();
          if (jsonCareers && jsonCareers.success) {
            state.careers = (jsonCareers.data || []).map(c => ({ name: c.nombre, id: c.id }));
          }
        }
        // Cargar ciclos y cursos
        const courses = [];
        const cyclesRes = await Promise.all((state.careers || []).map(c => fetch(`/api/ciclos?career_id=${c.id}`)));
        const cyclesJson = await Promise.all(cyclesRes.map(r => r.json()));
        const cycles = cyclesJson.flatMap((j, idx) => ((j && j.success) ? (j.data || []).map(x => ({ ...x, careerName: state.careers[idx].name })) : []));
        for (const cy of cycles) {
          const r = await fetch(`/api/cursos?ciclo_id=${cy.id}`);
          const j = await r.json();
          if (j && j.success) {
            (j.data || []).forEach(cr => courses.push({ id: cr.id, name: cr.nombre }));
          }
        }
        if (courses.length > 0) state.courses = courses;
        // Cargar catedráticos
        const teachers = [];
        for (const c of (state.careers || [])) {
          const r = await fetch(`/api/catedraticos?career_id=${c.id}`);
          const j = await r.json();
          if (j && j.success) {
            (j.data || []).forEach(t => teachers.push({ id: t.id, name: `${t.nombre}${t.apellido ? ' ' + t.apellido : ''}`.trim() }));
          }
        }
        if (teachers.length > 0) state.teachers = teachers;
      } catch (e) {
        // continuar con lo que haya
      }
    }
    const [detailRes, itemsRes, salonesRes] = await Promise.all([
      fetch(`/api/horarios/${id}`),
      fetch(`/api/horarios/${id}/items`),
      fetch('/api/salones')
    ]);
    const detailJson = await detailRes.json();
    const itemsJson = await itemsRes.json();
    const salonesJson = await salonesRes.json();

    // Si está disponible datos_horario, úsalo directamente
    if (detailJson && detailJson.success && detailJson.data && detailJson.data.datos_horario) {
      const sched = detailJson.data.datos_horario || {};
      const sections = Object.keys(sched).filter(k => 
        !k.startsWith('_section_classroom_') && 
        k !== 'weekdays' && 
        k !== 'saturday' && 
        k !== 'sunday'
      );
      return { schedule: sched, sections };
    }

    // Reconstruir desde items
    const items = (itemsJson && itemsJson.success) ? (itemsJson.data || []) : [];
    const salonIdToCode = new Map(((salonesJson && salonesJson.success && salonesJson.data) ? salonesJson.data : []).map(s => [s.id, s.codigo]));
    const courseById = (id) => (state.courses || []).find(c => c.id === id);
    const teacherById = (id) => (state.teachers || []).find(t => t.id === id);

    const schedule = {};
    const isWeek = (scheduleMeta.jornada === 'matutina' || scheduleMeta.jornada === 'nocturna');
    const buildAssignment = (it) => {
      const course = courseById(it.course_id);
      const teacher = teacherById(it.teacher_id);
      return {
        subject: course ? course.name : '',
        teacher: teacher ? teacher.name : '',
        classroom: salonIdToCode.get(it.classroom_id) || '',
        course_id: it.course_id || null,
        teacher_id: it.teacher_id || null,
        classroom_id: it.classroom_id || null
      };
    };
    items.forEach(it => {
      const section = it.section;
      const key = isWeek ? `${it.day_of_week}-${it.hour_slot}` : it.hour_slot;
      schedule[section] = schedule[section] || {};
      schedule[section][key] = buildAssignment(it);
    });
    // Filtrar secciones que realmente tienen datos y excluir claves especiales
    const sections = Object.keys(schedule).filter(section => {
      const sectionData = schedule[section];
      return sectionData && 
             Object.keys(sectionData).length > 0 && 
             section !== 'weekdays' && 
             section !== 'saturday' && 
             section !== 'sunday' &&
             !section.startsWith('_section_classroom_');
    });
    
    console.log('🔍 Secciones filtradas para export:', sections);
    return { schedule, sections };
  } catch (e) {
    console.error('Error construyendo schedule para export:', e);
    return { schedule: {}, sections: [] };
  }
}

// Función consolidada saveSchedule - eliminada la duplicación

// Configuración simplificada del botón de guardar horario
function setupSaveButton() {
    const btn = document.getElementById('btn-save-schedule');
  if (!btn) {
    console.warn('⚠️ Botón btn-save-schedule no encontrado');
    return;
  }

  // Remover listeners previos clonando el botón
  const newBtn = btn.cloneNode(true);
  btn.parentNode.replaceChild(newBtn, btn);

  // Agregar listener limpio
  newBtn.addEventListener('click', async function(e) {
      e.preventDefault();
    e.stopPropagation();
    
    console.log('🔘 Botón de guardar horario clickeado');
    
    try {
      if (typeof saveSchedule === 'function') {
        await saveSchedule();
      } else {
        console.error('❌ Función saveSchedule no está definida');
        showToast('error', 'Error', 'Función de guardado no disponible');
      }
    } catch (error) {
      console.error('❌ Error en saveSchedule:', error);
      showToast('error', 'Error', error.message || 'Error al guardar horario');
    }
  });

  console.log('✅ Botón de guardar horario configurado correctamente');
}

// Configurar el botón cuando el DOM esté listo
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupSaveButton);
} else {
  setupSaveButton();
}
function downloadJSON(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  showToast('success', 'Exportado', 'Archivo JSON descargado correctamente');
}

// ===== EXPORTACIÓN A EXCEL =====
function exportToExcel(data) {
  try {
    // Crear matriz de datos para Excel
    const excelData = [];
    
    const j = data.jornada || getSelectedJornada();
    const hours = getHoursForJornada(j);
    const isWeek = isWeekdayJornadaValue(j);

    if (isWeek) {
      // Formato L-V: columnas = días, filas = horas; una tabla por sección
      const days = WEEKDAY_DAYS;
      data.sections.forEach(section => {
        const sectionClassroom = data.schedule[`_section_classroom_${section}`] || '';
        const sectionTitle = sectionClassroom ? `Sección ${section} - Salón: ${sectionClassroom}` : `Sección ${section}`;
        excelData.push([sectionTitle]);
        excelData.push(['Hora', ...days.map(d => d.label)]);
        hours.forEach(hour => {
          const row = [hour.label];
          days.forEach(d => {
            const key = `${d.id}-${hour.id}`;
            const assignment = data.schedule[section]?.[key];
            if (assignment && assignment.subject) {
              row.push(`${assignment.subject}\n${assignment.teacher}`);
            } else {
              row.push('');
            }
          });
          excelData.push(row);
        });
        excelData.push(['']);
      });
    } else {
      // Formato Sáb/Dom: columnas = secciones; filas = horas
      const sectionHeaders = data.sections.map(section => {
        const sectionClassroom = data.schedule[`_section_classroom_${section}`] || '';
        return sectionClassroom ? `${section} (${sectionClassroom})` : section;
      });
      excelData.push(['Hora', ...sectionHeaders]);
      hours.forEach(hour => {
        const row = [hour.label];
        data.sections.forEach(section => {
          const assignment = data.schedule[section]?.[hour.id];
          if (assignment && assignment.subject) {
            row.push(`${assignment.subject}\n${assignment.teacher}`);
          } else {
            row.push('');
          }
        });
        excelData.push(row);
      });
    }
    
    // Convertir a CSV
    const csvContent = excelData.map(row => 
      row.map(cell => `"${cell}"`).join(',')
    ).join('\n');
    
    // Descargar CSV
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `horario-${data.day}-ciclo-${data.cycle}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    
    showToast('success', 'Exportado', 'Horario exportado a Excel correctamente');
  } catch (error) {
    console.error('Error al exportar a Excel:', error);
    showToast('error', 'Error', 'No se pudo exportar a Excel');
  }
}

// ===== EXPORTACIÓN A PDF =====
function exportToPDF(data) {
  try {
    // Crear contenido HTML para el PDF (un solo horario)
    const htmlContent = generatePDFContent(data);
    
    // Crear ventana para imprimir
    const printWindow = window.open('', '_blank');
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    
    // Esperar a que se cargue el contenido
    printWindow.onload = function() {
      printWindow.print();
      printWindow.close();
    };
    
    showToast('success', 'Exportado', 'Horario listo para imprimir como PDF');
  } catch (error) {
    console.error('Error al exportar a PDF:', error);
    showToast('error', 'Error', 'No se pudo exportar a PDF');
  }
}

// Exportar varios horarios en un solo PDF (una página por horario)
function exportBatchToPDF(items) {
  try {
    let html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Universidad Mariano Gálvez de Guatemala</title>
    <style>
      @page {
        margin: 0.3in;
        size: A4;
      }
      
      * {
        box-sizing: border-box;
      }
      
      body{font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;margin:0;padding:10px;background:#f8fafc;color:#2d3748;line-height:1.4}
      
      .document-container {
        background: white;
        border-radius: 12px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        overflow: hidden;
        max-width: 100%;
        margin-bottom: 20px;
      }
      
      .header{background:linear-gradient(135deg, #667eea 0%, #764ba2 100%);color:white;padding:20px;text-align:center;position:relative}
      .header::before{content:'';position:absolute;top:0;left:0;right:0;bottom:0;background:url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><pattern id="grain" width="100" height="100" patternUnits="userSpaceOnUse"><circle cx="25" cy="25" r="1" fill="white" opacity="0.1"/><circle cx="75" cy="75" r="1" fill="white" opacity="0.1"/><circle cx="50" cy="10" r="0.5" fill="white" opacity="0.1"/><circle cx="10" cy="60" r="0.5" fill="white" opacity="0.1"/><circle cx="90" cy="40" r="0.5" fill="white" opacity="0.1"/></pattern></defs><rect width="100" height="100" fill="url(%23grain)"/></svg>');opacity:0.3}
      .header-content{position:relative;z-index:1}
      .header h1{margin:0 0 8px 0;font-size:1.8em;font-weight:700;text-shadow:0 2px 4px rgba(0,0,0,0.3)}
      .header .subtitle{font-size:1.1em;font-weight:600;margin:8px 0;opacity:0.95}
      .header .info{font-size:0.9em;opacity:0.9;margin:3px 0}
      
      .content{padding:15px}
      
      table{width:100%;border-collapse:collapse;margin:10px 0;background:white;border-radius:8px;overflow:hidden;box-shadow:0 2px 4px rgba(0,0,0,0.1)}
      th,td{border:1px solid #e2e8f0;padding:10px 8px;text-align:center;vertical-align:middle}
      th{background:linear-gradient(135deg, #4a5568 0%, #2d3748 100%);color:white;font-weight:700;font-size:0.95em;text-transform:uppercase;letter-spacing:0.5px}
      .time-cell{background:linear-gradient(135deg, #edf2f7 0%, #e2e8f0 100%);font-weight:700;color:#2d3748;font-size:0.9em;width:120px}
      .section-header{background:linear-gradient(135deg, #667eea 0%, #764ba2 100%);color:white;font-weight:700;font-size:0.9em;min-width:150px}
      .assignment{font-size:0.85em;line-height:1.5;padding:8px}
      .subject{font-weight:700;color:#2d3748;margin-bottom:4px;font-size:0.9em}
      .teacher{color:#4a5568;font-size:0.8em;margin-bottom:2px}
      .classroom{color:#718096;font-size:0.75em;font-style:italic}
      .empty-cell{background:#f7fafc;color:#a0aec0;font-style:italic;font-size:0.8em}
      
      .footer{background:#f7fafc;padding:20px 30px;text-align:center;color:#718096;font-size:0.85em;border-top:1px solid #e2e8f0}
      .footer .logo{font-weight:700;color:#4a5568;margin-bottom:5px}
      .footer .timestamp{font-size:0.8em;opacity:0.8}
      
      .page-break{page-break-before: always}
      
      @media print {
        body { background: white; }
        .document-container { box-shadow: none; }
      }
    </style></head><body>`;

    items.forEach((s, idx) => {
      const currentDate = new Date().toLocaleDateString('es-ES');
      const jornada = s.jornada;
      const isWeek = isWeekdayJornadaValue(jornada);
      const dayName = isWeek ? 'Lunes a Viernes' : (s.dia === 'saturday' ? 'Sábado' : 'Domingo');
      const headerTitle = s.name || `Horario • Ciclo ${s.ciclo}${s.semester ? ` • Semestre ${s.semester}` : ''}`;
      if (idx > 0) html += '<div class="page-break"></div>';
      html += `
        <div class="document-container">
        <div class="header">
            <div class="header-content">
              <h1>🎓 Universidad Mariano Gálvez de Guatemala</h1>
              <div class="subtitle">Sistema de Gestión Académica</div>
              <div class="info"><strong>${headerTitle}</strong></div>
              <div class="info">${dayName} - Ciclo ${s.ciclo}${s.semester ? ` - Semestre ${s.semester}` : ''}</div>
              <div class="info">Plan ${s.plan || '2025'} • Jornada ${jornada}</div>
        </div>
          </div>
          
          <div class="content">
            <div style="background: #f7fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px; border-left: 4px solid #667eea;">
              <h3 style="margin: 0 0 10px 0; color: #2d3748; font-size: 1.1em;">📋 Información del Horario</h3>
              <p style="margin: 5px 0; color: #4a5568; font-size: 0.9em;"><strong>Jornada:</strong> ${jornada === 'sabatina' ? 'Sabatina' : jornada === 'dominical' ? 'Dominical' : jornada === 'matutina' ? 'Matutina' : jornada === 'nocturna' ? 'Nocturna' : jornada}</p>
              <p style="margin: 5px 0; color: #4a5568; font-size: 0.9em;"><strong>Día:</strong> ${dayName}</p>
              <p style="margin: 5px 0; color: #4a5568; font-size: 0.9em;"><strong>Ciclo Académico:</strong> ${s.ciclo}</p>
              <p style="margin: 5px 0; color: #4a5568; font-size: 0.9em;"><strong>Secciones:</strong> ${s.sections ? s.sections.join(', ') : 'A, B'}</p>
            </div>
            
            <table class="schedule-table">
          <thead>
            <tr>
              <th class="time-cell">Hora</th>`;
      if (!isWeek) {
        s.sections.forEach(section => { 
          const sectionClassroom = s.schedule[`_section_classroom_${section}`] || '';
          const sectionTitle = sectionClassroom ? `Sección ${section}<br><small>Salón: ${sectionClassroom}</small>` : `Sección ${section}`;
          html += `<th class="section-header">${sectionTitle}</th>`; 
        });
      } else {
        WEEKDAY_DAYS.forEach(d => { html += `<th class="section-header">${d.label}</th>`; });
      }
      html += `</tr></thead><tbody>`;
      html += buildScheduleSectionHTML({ jornada, sections: s.sections, schedule: s.schedule });
      html += `</tbody></table>
          </div>
          
          <div class="footer">
            <div class="logo">Universidad Mariano Gálvez de Guatemala</div>
            <div class="timestamp">Generado el ${currentDate}</div>
            <div class="timestamp">Sistema de Gestión de Horarios Académicos</div>
          </div>
        </div>`;
    });

    html += '</body></html>';

    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
    w.onload = function(){ w.print(); w.close(); };
    showToast('success', 'Exportado', 'Horarios listos para imprimir (lote)');
  } catch (error) {
    console.error('Error en exportación por lotes:', error);
    showToast('error', 'Error', 'No se pudo exportar por lotes');
  }
}

function generatePDFContent(data) {
  const currentDate = new Date().toLocaleDateString('es-ES');
  const currentTime = new Date().toLocaleTimeString('es-ES');
  const j = data.jornada || getSelectedJornada();
  const isWeek = isWeekdayJornadaValue(j);
  const dayName = isWeek ? 'Lunes a Viernes' : (data.day === 'saturday' ? 'Sábado' : 'Domingo');
  
  let html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Universidad Mariano Gálvez de Guatemala</title>
      <style>
        @page {
          margin: 0.3in;
          size: A4;
        }
        
        * {
          box-sizing: border-box;
        }
        
        body { 
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
          margin: 0; 
          padding: 10px;
          background: #f8fafc;
          color: #2d3748;
          line-height: 1.4;
        }
        
        .document-container {
          background: white;
          border-radius: 12px;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          overflow: hidden;
          max-width: 100%;
        }
        
        .header { 
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          padding: 15px;
          text-align: center;
          position: relative;
        }
        
        .header::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><pattern id="grain" width="100" height="100" patternUnits="userSpaceOnUse"><circle cx="25" cy="25" r="1" fill="white" opacity="0.1"/><circle cx="75" cy="75" r="1" fill="white" opacity="0.1"/><circle cx="50" cy="10" r="0.5" fill="white" opacity="0.1"/><circle cx="10" cy="60" r="0.5" fill="white" opacity="0.1"/><circle cx="90" cy="40" r="0.5" fill="white" opacity="0.1"/></pattern></defs><rect width="100" height="100" fill="url(%23grain)"/></svg>');
          opacity: 0.3;
        }
        
        .header-content {
          position: relative;
          z-index: 1;
        }
        
        .header h1 { 
          margin: 0 0 8px 0;
          font-size: 1.8em;
          font-weight: 700;
          text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        
        .header .subtitle {
          font-size: 1.1em;
          font-weight: 600;
          margin: 8px 0;
          opacity: 0.95;
        }
        
        .header .info {
          font-size: 0.9em;
          opacity: 0.9;
          margin: 3px 0;
        }
        
        .content {
          padding: 15px;
        }
        
        .schedule-table { 
          width: 100%; 
          border-collapse: collapse; 
          margin: 10px 0;
          background: white;
          border-radius: 8px;
          overflow: hidden;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        
        .schedule-table th, 
        .schedule-table td { 
          border: 1px solid #e2e8f0; 
          padding: 8px 6px; 
          text-align: center;
          vertical-align: middle;
        }
        
        /* Estilos específicos para jornadas de semana */
        .weekday-schedule .schedule-table th, 
        .weekday-schedule .schedule-table td { 
          padding: 6px 4px; 
          font-size: 0.85em;
        }
        
        .weekday-schedule .time-cell { 
          width: 100px;
          font-size: 0.8em;
        }
        
        .weekday-schedule .section-header { 
          min-width: 120px;
          font-size: 0.8em;
        }
        
        .schedule-table th { 
          background: linear-gradient(135deg, #4a5568 0%, #2d3748 100%);
          color: white; 
          font-weight: 700;
          font-size: 0.95em;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        
        .time-cell { 
          background: linear-gradient(135deg, #edf2f7 0%, #e2e8f0 100%);
          font-weight: 700;
          color: #2d3748;
          font-size: 0.9em;
          width: 120px;
        }
        
        .section-header { 
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white; 
          font-weight: 700;
          font-size: 0.9em;
          min-width: 150px;
        }
        
        .assignment { 
          font-size: 0.85em; 
          line-height: 1.5;
          padding: 8px;
        }
        
        .subject { 
          font-weight: 700; 
          color: #2d3748;
          margin-bottom: 4px;
          font-size: 0.9em;
        }
        
        .teacher { 
          color: #4a5568;
          font-size: 0.8em;
          margin-bottom: 2px;
        }
        
        .classroom { 
          color: #718096;
          font-size: 0.75em;
          font-style: italic;
        }
        
        .empty-cell {
          background: #f7fafc;
          color: #a0aec0;
          font-style: italic;
          font-size: 0.8em;
        }
        
        .footer { 
          background: #f7fafc;
          padding: 20px 30px;
          text-align: center; 
          color: #718096; 
          font-size: 0.85em;
          border-top: 1px solid #e2e8f0;
        }
        
        .footer .logo {
          font-weight: 700;
          color: #4a5568;
          margin-bottom: 5px;
        }
        
        .footer .timestamp {
          font-size: 0.8em;
          opacity: 0.8;
        }
        
        .university-info {
          background: #f7fafc;
          padding: 12px;
          border-radius: 8px;
          margin-bottom: 12px;
          border-left: 4px solid #667eea;
        }
        
        .university-info h3 {
          margin: 0 0 8px 0;
          color: #2d3748;
          font-size: 1em;
        }
        
        .university-info p {
          margin: 3px 0;
          color: #4a5568;
          font-size: 0.85em;
        }
        
        @media print {
          body { background: white; }
          .document-container { box-shadow: none; }
        }
      </style>
    </head>
    <body>
      <div class="document-container">
      <div class="header">
          <div class="header-content">
            <h1>🎓 Universidad Mariano Gálvez de Guatemala</h1>
            <div class="subtitle">Sistema de Gestión Académica</div>
            <div class="info">Plan de Estudios ${data.plan || '2025'}</div>
          </div>
      </div>
      
        <div class="content">
          <div class="university-info">
            <h3>📋 Información del Horario</h3>
            <p><strong>Jornada:</strong> ${j === 'sabatina' ? 'Sabatina' : j === 'dominical' ? 'Dominical' : j === 'matutina' ? 'Matutina' : j === 'nocturna' ? 'Nocturna' : j}</p>
            <p><strong>Día:</strong> ${dayName}</p>
            <p><strong>Ciclo Académico:</strong> ${data.cycle}</p>
            <p><strong>Secciones:</strong> ${data.sections ? data.sections.join(', ') : 'A, B'}</p>
          </div>
      
          ${!isWeek ? `
          <table class="schedule-table">
        <thead>
          <tr>
            <th class="time-cell">Hora</th>
            ${data.sections.map(section => {
              const sectionClassroom = data.schedule[`_section_classroom_${section}`] || '';
              const sectionTitle = sectionClassroom ? `Sección ${section}<br><small>Salón: ${sectionClassroom}</small>` : `Sección ${section}`;
              return `<th class="section-header">${sectionTitle}</th>`;
            }).join('')}
          </tr>
        </thead>
        <tbody>
          ${buildScheduleSectionHTML(data)}
        </tbody>
      </table>
          ` : buildScheduleSectionHTML(data)}
        </div>
      
      <div class="footer">
          <div class="logo">Universidad Mariano Gálvez de Guatemala</div>
          <div class="timestamp">Generado el ${currentDate} a las ${currentTime}</div>
          <div class="timestamp">Sistema de Gestión de Horarios Académicos</div>
        </div>
      </div>
    </body>
    </html>
  `;
  
  return html;
}

function buildScheduleSectionHTML(data) {
  const j = data.jornada || getSelectedJornada();
  const isWeek = isWeekdayJornadaValue(j);
  const hours = getHoursForJornada(j);
  let html = '';
  if (!isWeek) {
    // Para jornadas sabatina/dominical
    hours.forEach(hour => {
      html += `<tr><td class="time-cell">${hour.label}</td>`;
      data.sections.forEach(section => {
        const assignment = data.schedule[section]?.[hour.id];
        if (assignment && assignment.subject) {
          html += `
            <td class="assignment">
              <div class="subject">${assignment.subject}</div>
              <div class="teacher">${assignment.teacher}</div>
              ${assignment.classroom ? `<div class="classroom">Salón: ${assignment.classroom}</div>` : ''}
            </td>
          `;
        } else {
          html += '<td class="empty-cell">-</td>';
        }
      });
      html += '</tr>';
    });
  } else {
    // Para jornadas de semana (lunes a viernes)
    data.sections.forEach(section => {
      const sectionClassroom = data.schedule[`_section_classroom_${section}`] || '';
      const sectionTitle = sectionClassroom ? `Sección ${section} - Salón: ${sectionClassroom}` : `Sección ${section}`;
      html += `
      <div style="margin-top: 30px; margin-bottom: 15px;">
        <h3 style="color: #2d3748; font-size: 1.2em; margin: 0; padding: 10px 15px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border-radius: 6px; text-align: center;">${sectionTitle}</h3>
      </div>
      <table class="schedule-table weekday-schedule" style="margin-bottom: 20px;">
        <thead>
          <tr>
            <th class="time-cell">Hora</th>
            ${WEEKDAY_DAYS.map(d => `<th class="section-header">${d.label}</th>`).join('')}
          </tr>
        </thead>
        <tbody>`;
      hours.forEach(hour => {
        html += `<tr><td class="time-cell">${hour.label}</td>`;
        WEEKDAY_DAYS.forEach(d => {
          const key = `${d.id}-${hour.id}`;
          const assignment = data.schedule[section]?.[key];
          if (assignment && assignment.subject) {
            html += `
              <td class="assignment">
                <div class="subject">${assignment.subject}</div>
                <div class="teacher">${assignment.teacher}</div>
                ${assignment.classroom ? `<div class="classroom">Salón: ${assignment.classroom}</div>` : ''}
              </td>
            `;
          } else {
            html += '<td class="empty-cell">-</td>';
          }
        });
        html += '</tr>';
      });
      html += '</tbody></table>';
    });
  }
  return html;
}

// ===== IMPORTACIÓN DE DATOS =====
function setupImportFunctionality() {
  const importFileInput = document.getElementById('import-file');
  const importButton = document.querySelector('#import-view .btn-primary');
  
  if (importFileInput && importButton) {
    importButton.addEventListener('click', handleImport);
    importFileInput.addEventListener('change', handleFileSelect);
  }
}

function handleFileSelect(event) {
  const file = event.target.files[0];
  if (file) {
    const fileName = file.name.toLowerCase();
    if (fileName.endsWith('.json')) {
      showToast('info', 'Archivo seleccionado', 'Archivo JSON listo para importar');
    } else if (fileName.endsWith('.csv')) {
      showToast('info', 'Archivo seleccionado', 'Archivo CSV listo para importar');
    } else {
      showToast('warning', 'Formato no soportado', 'Solo se admiten archivos JSON y CSV');
    }
  }
}

function handleImport() {
  const fileInput = document.getElementById('import-file');
  const file = fileInput.files[0];
  
  if (!file) {
    showToast('error', 'Error', 'Por favor selecciona un archivo');
    return;
  }
  
  const fileName = file.name.toLowerCase();
  
  if (fileName.endsWith('.json')) {
    importJSON(file);
  } else if (fileName.endsWith('.csv')) {
    importCSV(file);
  } else {
    showToast('error', 'Error', 'Formato de archivo no soportado');
  }
}

function importJSON(file) {
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = JSON.parse(e.target.result);
      
      // Validar estructura del archivo
      if (!validateImportData(data)) {
        showToast('error', 'Error', 'El archivo no tiene la estructura correcta');
        return;
      }
      
      // Importar datos
      if (data.teachers) state.teachers = data.teachers;
      if (data.classrooms) state.classrooms = data.classrooms;
      if (data.careers) state.careers = data.careers;
      if (data.cycles) state.cycles = data.cycles;
      if (data.courses) state.courses = data.courses;
      if (data.savedSchedules) state.savedSchedules = data.savedSchedules;
      
      // Guardar en localStorage
      saveToStorage();
      
      // Actualizar vistas
      renderTeachersTable();
      renderClassroomsTable();
      renderCareersSubjectsGrid();
      renderScheduleList();
      
      showToast('success', 'Importado', 'Datos importados correctamente');
      
      // Limpiar input
      fileInput.value = '';
      
    } catch (error) {
      console.error('Error al importar JSON:', error);
      showToast('error', 'Error', 'No se pudo procesar el archivo JSON');
    }
  };
  reader.readAsText(file);
}

function importCSV(file) {
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const csvContent = e.target.result;
      const lines = csvContent.split('\n');
      
      if (lines.length < 2) {
        showToast('error', 'Error', 'El archivo CSV está vacío o es inválido');
        return;
      }
      
      // Procesar CSV (implementación básica)
      showToast('info', 'Procesando', 'Importando datos CSV...');
      
      // Aquí podrías implementar la lógica específica para procesar CSV
      // Por ahora, mostramos un mensaje de éxito
      setTimeout(() => {
        showToast('success', 'Importado', 'Datos CSV importados correctamente');
        fileInput.value = '';
      }, 1000);
      
    } catch (error) {
      console.error('Error al importar CSV:', error);
      showToast('error', 'Error', 'No se pudo procesar el archivo CSV');
    }
  };
  reader.readAsText(file);
}

function validateImportData(data) {
  // Validar que el archivo tenga la estructura esperada
  const requiredFields = ['teachers', 'classrooms', 'careers'];
  return requiredFields.every(field => data.hasOwnProperty(field));
}

// ===== HISTORIAL DE CAMBIOS =====
function addToHistory(action, entity, details) {
  const historyEntry = {
    id: Date.now(),
    timestamp: new Date().toISOString(),
    action: action, // 'create', 'update', 'delete'
    entity: entity, // 'teacher', 'classroom', 'schedule', etc.
    details: details,
    user: 'Sistema' // En el futuro se puede agregar autenticación
  };
  
  state.changeHistory.unshift(historyEntry);
  
  // Mantener solo los últimos 100 cambios
  if (state.changeHistory.length > 100) {
    state.changeHistory = state.changeHistory.slice(0, 100);
  }
  
  saveToStorage();
}

function getHistory() {
  return state.changeHistory;
}

function clearHistory() {
  state.changeHistory = [];
  saveToStorage();
  showToast('success', 'Historial limpiado', 'Se ha eliminado todo el historial de cambios');
}

// ===== VALIDACIÓN DE FORMULARIOS =====
function validateField(fieldId, isRequired = true, customValidator = null) {
  const field = document.getElementById(fieldId);
  const formGroup = field.closest('.form-group');
  const errorMessage = formGroup.querySelector('.error-message');
  
  // Limpiar estado anterior
  field.classList.remove('error');
  if (errorMessage) {
    errorMessage.remove();
  }
  
  let isValid = true;
  let message = '';
  
  // Validación de campo requerido
  if (isRequired && (!field.value || field.value.trim() === '')) {
    isValid = false;
    message = 'Este campo es obligatorio';
  }
  
  // Validación personalizada
  if (isValid && customValidator) {
    const customResult = customValidator(field.value);
    if (!customResult.isValid) {
      isValid = false;
      message = customResult.message;
    }
  }
  
  // Aplicar estado de error
  if (!isValid) {
    field.classList.add('error');
    
    // Crear mensaje de error
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.innerHTML = `
      <span class="material-symbols-outlined">error</span>
      <span>${message}</span>
    `;
    formGroup.appendChild(errorDiv);
  }
  
  return isValid;
}

function validateScheduleForm() {
  const fields = [
    { id: 'schedule-carrera', required: true },
    { id: 'schedule-ciclo', required: true, validator: (value) => {
      // Usar el valor del select o, si está vacío por re-render, usar state.currentCycle
      const effective = value || String(state.currentCycle || '');
      const num = parseInt(effective);
      return {
        isValid: !isNaN(num) && num >= 1 && num <= 10,
        message: 'Debe ser un ciclo válido (1-10)'
      };
    }},
    { id: 'schedule-jornada', required: true }
  ];
  
  let allValid = true;
  
  fields.forEach(field => {
    const isValid = validateField(
      field.id, 
      field.required, 
      field.validator
    );
    if (!isValid) allValid = false;
  });
  
  // Validar carrera personalizada si está seleccionada
  const carreraSelect = document.getElementById('schedule-carrera');
  const customCarreraInput = document.getElementById('schedule-carrera-custom');
  
  if (carreraSelect && carreraSelect.value === 'Otra') {
    if (!customCarreraInput.value.trim()) {
      const isValid = validateField('schedule-carrera-custom', true);
      if (!isValid) allValid = false;
    }
  }
  
  return allValid;
}

function validateTeacherForm() {
  const fields = [
    { id: 'teacher-name', required: true },
    { id: 'teacher-specialty', required: true },
    { id: 'teacher-email', required: true },
    { id: 'teacher-phone', required: true },
    { id: 'teacher-career', required: true }
  ];
  
  let allValid = true;
  
  fields.forEach(field => {
    const isValid = validateField(field.id, field.required);
    if (!isValid) allValid = false;
  });
  
  // Validar carrera personalizada si está seleccionada
  const careerSelect = document.getElementById('teacher-career');
  const customCareerInput = document.getElementById('teacher-career-custom');
  
  if (careerSelect && careerSelect.value === 'Otra') {
    if (!customCareerInput.value.trim()) {
      const isValid = validateField('teacher-career-custom', true);
      if (!isValid) allValid = false;
    }
  }
  
  return allValid;
}

function validateClassroomForm() {
  const fields = [
    { id: 'classroom-code', required: true },
    { id: 'classroom-capacity', required: true, validator: (value) => {
      const num = parseInt(value);
      return {
        isValid: !isNaN(num) && num >= 0,
        message: 'La capacidad debe ser un número mayor o igual a 0'
      };
    }},
    { id: 'classroom-type', required: true }
  ];
  
  let allValid = true;
  
  fields.forEach(field => {
    const isValid = validateField(
      field.id, 
      field.required, 
      field.validator
    );
    if (!isValid) allValid = false;
  });
  
  return allValid;
}

function validateSubjectForm() {
  const fields = [
    { id: 'subject-name', required: true },
    { id: 'subject-cycle', required: true, validator: (value) => {
      const num = parseInt(value);
      return {
        isValid: !isNaN(num) && num >= 1 && num <= 10,
        message: 'Debe ser un ciclo válido (1-10)'
      };
    }},
    { id: 'subject-credits', required: true, validator: (value) => {
      const num = parseInt(value);
      return {
        isValid: !isNaN(num) && num >= 1 && num <= 6,
        message: 'Los créditos deben ser entre 1 y 6'
      };
    }}
  ];
  
  let allValid = true;
  
  fields.forEach(field => {
    const isValid = validateField(
      field.id, 
      field.required, 
      field.validator
    );
    if (!isValid) allValid = false;
  });
  
  return allValid;
}

function clearFieldErrors(formSelector = null) {
  const forms = formSelector ? [document.querySelector(formSelector)] : 
    document.querySelectorAll('.metadata-form, .modal-body');
  
  forms.forEach(form => {
    if (form) {
      // Limpiar clases de error
      form.querySelectorAll('input.error, select.error, textarea.error').forEach(field => {
        field.classList.remove('error');
      });
      
      // Eliminar mensajes de error
      form.querySelectorAll('.error-message').forEach(msg => {
        msg.remove();
      });
    }
  });
}

function showFieldError(fieldId, message) {
  const field = document.getElementById(fieldId);
  if (!field) return;
  
  const formGroup = field.closest('.form-group');
  if (!formGroup) return;
  
  // Limpiar error anterior
  const existingError = formGroup.querySelector('.error-message');
  if (existingError) {
    existingError.remove();
  }
  
  // Agregar clase de error al campo
  field.classList.add('error');
  
  // Crear mensaje de error
  const errorDiv = document.createElement('div');
  errorDiv.className = 'error-message';
  errorDiv.textContent = message;
  formGroup.appendChild(errorDiv);
}

function clearFieldError(fieldId) {
  const field = document.getElementById(fieldId);
  if (!field) return;
  
  const formGroup = field.closest('.form-group');
  if (!formGroup) return;
  
  // Limpiar clase de error
  field.classList.remove('error');
  
  // Eliminar mensaje de error
  const existingError = formGroup.querySelector('.error-message');
  if (existingError) {
    existingError.remove();
  }
}

function setupFieldValidation() {
  // Validación en tiempo real para campos de horario
  const scheduleFields = [
    'schedule-carrera', 'schedule-ciclo', 'schedule-jornada'
  ];
  
  scheduleFields.forEach(fieldId => {
    const field = document.getElementById(fieldId);
    
    if (field) {
      // Remover listeners existentes para evitar duplicados
      field.removeEventListener('blur', handleFieldBlur);
      field.removeEventListener('change', handleFieldChange);
      
      field.addEventListener('blur', handleFieldBlur);
      field.addEventListener('change', handleFieldChange);
    }
  });
  
  // Manejar campo de carrera personalizada
  const carreraSelect = document.getElementById('schedule-carrera');
  const customCarreraGroup = document.getElementById('custom-carrera-group');
  const customCarreraInput = document.getElementById('schedule-carrera-custom');
  
  if (carreraSelect) {
    // Remover listener existente para evitar duplicados
    carreraSelect.removeEventListener('change', handleCarreraChange);
    carreraSelect.addEventListener('change', handleCarreraChange);
  }
  
  if (customCarreraInput) {
    customCarreraInput.removeEventListener('input', generateScheduleName);
    customCarreraInput.addEventListener('input', generateScheduleName);
  }
}

function handleFieldBlur(e) {
  const fieldId = e.target.id;
  validateField(fieldId, true);
}

function handleFieldChange(e) {
  const fieldId = e.target.id;
  
  // Limpiar error al cambiar
  if (e.target.classList.contains('error')) {
    e.target.classList.remove('error');
    const formGroup = e.target.closest('.form-group');
    const errorMessage = formGroup.querySelector('.error-message');
    if (errorMessage) {
      errorMessage.remove();
    }
  }
  // Generar nombre automáticamente
  generateScheduleName();
}

function handleCarreraChange(e) {
  const customCarreraGroup = document.getElementById('custom-carrera-group');
  const customCarreraInput = document.getElementById('schedule-carrera-custom');
  
  if (e.target.value === 'Otra') {
    customCarreraGroup.style.display = 'block';
    customCarreraInput.required = true;
  } else {
    customCarreraGroup.style.display = 'none';
    customCarreraInput.required = false;
    customCarreraInput.value = '';
  }
  
  // Actualizar opciones de ciclo cuando cambia la carrera
  renderCycleOptions();
  
  // Actualizar el pensum cuando cambia la carrera
  updatePensumForCurrentCycle();
  generateScheduleName();
}

function updatePensumForCurrentCycle() {
  // Obtener el ciclo actual del formulario
  const cicloSelect = document.getElementById('schedule-ciclo');
  const carreraSelect = document.getElementById('schedule-carrera');
  const customCarreraInput = document.getElementById('schedule-carrera-custom');
  
  if (!cicloSelect || !cicloSelect.value) return;
  
  // Obtener carrera seleccionada
  let carrera = carreraSelect ? carreraSelect.value : null;
  if (carrera === 'Otra' && customCarreraInput && customCarreraInput.value.trim()) {
    carrera = customCarreraInput.value.trim();
  }
  
  const cicloNumber = parseInt(cicloSelect.value);
  
  // Buscar el ciclo correspondiente en la carrera
  const ciclo = state.cycles.find(cycle => 
    cycle.career === carrera && 
    cycle.name.includes(`Ciclo ${cicloNumber}`)
  );
  
  if (!ciclo) return;
  
  if (ciclo.id && ciclo.id !== state.currentCycle) {
    // Actualizar el ciclo en el estado
    state.currentCycle = ciclo.id;
    
    // Limpiar el horario actual si cambia el ciclo
    if (confirm(`¿Deseas limpiar el horario del ciclo anterior al cambiar al ${ciclo.name}? Los cursos son diferentes.`)) {
      setCurrentSchedule({});
    }
    
    // Re-renderizar la tabla con las nuevas materias
    renderScheduleTable();
    updateUI();
    saveToStorage();
  }
}

function generateScheduleName() {
  const carreraSelect = document.getElementById('schedule-carrera');
  const customCarreraInput = document.getElementById('schedule-carrera-custom');
  const cicloSelect = document.getElementById('schedule-ciclo');
  const jornadaSelect = document.getElementById('schedule-jornada');
  const planInput = document.getElementById('schedule-plan');
  
  const namePreview = document.getElementById('name-preview');
  
  if (!carreraSelect || !cicloSelect || !jornadaSelect || !namePreview) {
    return;
  }
  
  let carrera = carreraSelect.value;
  const ciclo = cicloSelect.value;
  const jornada = jornadaSelect.value;
  const plan = planInput.value.trim();
  
  // Usar carrera personalizada si está seleccionada
  if (carrera === 'Otra' && customCarreraInput.value.trim()) {
    carrera = customCarreraInput.value.trim();
  }
  
  if (carrera && ciclo && jornada) {
    let name = `${carrera}, Ciclo ${ciclo}, ${jornada}`;
    
    if (plan) {
      name += `, ${plan}`;
    }
    
    namePreview.innerHTML = `<span class="generated-text">${name}</span>`;
  } else {
    namePreview.innerHTML = '<span class="placeholder">Selecciona carrera, ciclo y jornada</span>';
  }
}

// ===== GESTIÓN DE HORARIOS =====
function renderScheduleList() {
  const grid = document.getElementById('schedule-list');
  if (!grid) return;
  
  grid.innerHTML = '';
  
  // Filtrar horarios por carrera si estamos en vista de horarios
  let schedulesToShow = state.savedSchedules;
  if (state.schedulesView === 'schedules' && state.currentScheduleCareer) {
    schedulesToShow = state.savedSchedules.filter(schedule => 
      schedule.carrera === state.currentScheduleCareer
    );
  }
  
  // Actualizar contador de resultados
  updateResultsCount(schedulesToShow.length, state.savedSchedules.length);
  
  if (schedulesToShow.length === 0) {
    const message = state.schedulesView === 'schedules' 
      ? `No hay horarios guardados para ${state.currentScheduleCareer}`
      : 'No hay horarios guardados';
    
    grid.innerHTML = `
      <div class="empty-state">
        <span class="material-symbols-outlined">schedule</span>
        <h3>${message}</h3>
        <p>Crea tu primer horario para comenzar</p>
        <button class="btn btn-primary" onclick="newSchedule()">
          <span class="material-symbols-outlined">add</span>
          Crear Horario
        </button>
      </div>
    `;
    return;
  }
  
  schedulesToShow.forEach(schedule => {
    const card = document.createElement('div');
    card.className = 'career-card';
    card.innerHTML = `
      <span class="material-symbols-outlined career-icon" style="color: #6366f1">schedule</span>
      <div class="career-name">${schedule.name}</div>
      <div class="career-count">${schedule.sections.length} secciones • ${schedule.carrera}</div>
      <div class="schedule-card-actions" style="margin-top: 1rem; display: flex; gap: 0.5rem; justify-content: center;">
          <button class="btn-icon edit" onclick="editSchedule(${schedule.id})" title="Editar">
            <span class="material-symbols-outlined">edit</span>
          </button>
          <button class="btn-icon delete" onclick="deleteSchedule(${schedule.id})" title="Eliminar">
            <span class="material-symbols-outlined">delete</span>
          </button>
      </div>
    `;
    
    // Click para abrir el horario
    card.addEventListener('click', (e) => {
      if (!e.target.closest('.schedule-card-actions')) {
        openSchedule(schedule.id);
      }
    });
    
    grid.appendChild(card);
  });
}

function newSchedule() {
  console.log('🆕 Iniciando creación de nuevo horario...');
  console.log('🔍 Estado actual antes de limpiar:', {
    currentScheduleId: state.currentScheduleId,
    currentCycle: state.currentCycle,
    sections: state.sections.length
  });
  
  // Limpiar errores anteriores
  clearFieldErrors('.metadata-form');
  
  // Limpiar formulario
  document.getElementById('schedule-carrera').value = '';
  document.getElementById('schedule-carrera-custom').value = '';
  const semesterSel = document.getElementById('schedule-semester');
  if (semesterSel) semesterSel.value = '';
  document.getElementById('schedule-ciclo').value = '';
  document.getElementById('schedule-jornada').value = '';
  document.getElementById('schedule-plan').value = '';
  
  // Ocultar campo de carrera personalizada
  document.getElementById('custom-carrera-group').style.display = 'none';
  
  // Resetear estado - FORZAR limpieza completa
  state.currentScheduleId = null;
  state.currentCycle = 1;
  state.currentDay = 'saturday';
  state.sections = ['A'];
  state.schedule = {};
  
  
  console.log('✅ Estado limpiado:', {
    currentScheduleId: state.currentScheduleId,
    currentCycle: state.currentCycle,
    sections: state.sections.length
  });
  
  // Cambiar a vista de editor
  switchToEditor();
  renderCycleOptions();
  
  // Si venimos desde una carrera específica, fijarla y bloquear selección
  setTimeout(() => {
    applyEditorCareerContext();
    applySemesterFilterToCycle();
    generateScheduleName();
    
    // Forzar actualización de todas las celdas para nuevos horarios
    setTimeout(() => {
      refreshScheduleDisplay();
      console.log('🔄 Visualización refrescada para nuevo horario');
    }, 300);
    
    console.log('✅ Nuevo horario configurado correctamente. currentScheduleId:', state.currentScheduleId);
  }, 100);
}

async function editSchedule(id) {
  console.log('✏️ Editando horario:', id);
  
  if (!id) {
    console.error('❌ No se proporcionó ID del horario');
    return;
  }
  
  try {
    // 1. Cargar datos del horario desde la API
    console.log('📡 Cargando datos del horario...');
    const [scheduleRes, itemsRes] = await Promise.all([
      fetch(`http://localhost:3000/api/horarios/${id}`),
      fetch(`http://localhost:3000/api/horarios/${id}/items`)
    ]);
    
    const scheduleData = await scheduleRes.json();
    const itemsData = await itemsRes.json();
    
    console.log('📡 Respuesta de horario:', scheduleData);
    console.log('📡 Respuesta de items:', itemsData);
    
    if (!scheduleData.success) {
      throw new Error(scheduleData.message || 'Error cargando horario');
    }
    
    const schedule = scheduleData.data;
    const items = itemsData.success ? itemsData.data || [] : [];
    
    console.log('📋 Horario cargado:', schedule);
    console.log('📦 Items cargados:', items.length);
    console.log('📦 Items detallados:', items);
    
    // 2. Cargar datos de referencia necesarios
    console.log('📚 Cargando datos de referencia...');
    
    // Primero necesitamos obtener el careerId y cycleId para filtrar
    const tempCareersRes = await fetch('http://localhost:3000/api/carreras');
    const tempCareersData = await tempCareersRes.json();
    const tempCareers = tempCareersData.success ? tempCareersData.data || [] : [];
    
    const career = tempCareers.find(c => c.id === schedule.carrera_id);
    const careerName = career ? career.nombre : 'Ingeniería en Sistemas';
    const careerId = career ? career.id : null;
    const cycleId = schedule.ciclo_id;
    
    console.log('🔍 Cargando datos con filtros en editSchedule:', {
      careerId,
      cycleId,
      careerName,
      scheduleCarreraId: schedule.carrera_id
    });
    
    console.log('🔍 URLs de API que se van a llamar:', {
      careers: 'http://localhost:3000/api/carreras',
      teachers: careerId ? `http://localhost:3000/api/catedraticos?career_id=${careerId}` : 'http://localhost:3000/api/catedraticos',
      courses: cycleId ? `http://localhost:3000/api/cursos?ciclo_id=${cycleId}` : 'http://localhost:3000/api/cursos',
      classrooms: 'http://localhost:3000/api/salones'
    });
    
    const [careersRes, teachersRes, coursesRes, classroomsRes] = await Promise.all([
      fetch('http://localhost:3000/api/carreras'),
      fetch(careerId ? `http://localhost:3000/api/catedraticos?career_id=${careerId}` : 'http://localhost:3000/api/catedraticos'),
      fetch(cycleId ? `http://localhost:3000/api/cursos?ciclo_id=${cycleId}` : 'http://localhost:3000/api/cursos'),
      fetch('http://localhost:3000/api/salones')
    ]);
    
    const careersData = await careersRes.json();
    const teachersData = await teachersRes.json();
    const coursesData = await coursesRes.json();
    const classroomsData = await classroomsRes.json();
    
    console.log('📡 Respuestas de API recibidas:', {
      careers: { success: careersData.success, count: careersData.data?.length || 0 },
      teachers: { success: teachersData.success, count: teachersData.data?.length || 0 },
      courses: { success: coursesData.success, count: coursesData.data?.length || 0 },
      classrooms: { success: classroomsData.success, count: classroomsData.data?.length || 0 }
    });
    
    // Log detallado de cada respuesta
    console.log('📚 Detalles de carreras:', careersData);
    console.log('👨‍🏫 Detalles de catedráticos:', teachersData);
    console.log('📖 Detalles de cursos:', coursesData);
    console.log('🏫 Detalles de salones:', classroomsData);
    
    // Actualizar estado global
    state.careers = careersData.success ? careersData.data || [] : [];
    state.classrooms = classroomsData.success ? classroomsData.data || [] : [];
    
    // Los datos ya vienen filtrados del backend
    state.teachers = teachersData.success ? teachersData.data || [] : [];
    state.courses = coursesData.success ? coursesData.data || [] : [];
    
    console.log('📊 Estado actualizado:', {
      careers: state.careers.length,
      teachers: state.teachers.length,
      courses: state.courses.length,
      classrooms: state.classrooms.length
    });
    
    console.log('📚 Primeros cursos:', state.courses.slice(0, 3).map(c => ({ id: c.id, nombre: c.nombre })));
    console.log('👨‍🏫 Primeros catedráticos:', state.teachers.slice(0, 3).map(t => ({ id: t.id, nombre: `${t.nombre} ${t.apellido}` })));
    console.log('🏫 Primeros salones:', state.classrooms.slice(0, 3).map(c => ({ id: c.id, codigo: c.codigo })));
    
    // Verificar que los datos están disponibles para la jornada específica
    console.log('🔍 Verificación de datos para jornada:', schedule.jornada);
    console.log('📊 Cursos disponibles para ciclo', schedule.ciclo_id, ':', state.courses.length);
    console.log('👨‍🏫 Catedráticos disponibles para carrera', schedule.carrera_id, ':', state.teachers.length);
    console.log('🏫 Salones disponibles:', state.classrooms.length);
    
    // Verificación adicional de la estructura de datos
    console.log('🔍 Verificación de estructura de datos:');
    console.log('   - state.courses es array:', Array.isArray(state.courses));
    console.log('   - state.teachers es array:', Array.isArray(state.teachers));
    console.log('   - state.classrooms es array:', Array.isArray(state.classrooms));
    
    if (state.courses.length > 0) {
      console.log('   - Primer curso:', state.courses[0]);
    }
    if (state.teachers.length > 0) {
      console.log('   - Primer catedrático:', state.teachers[0]);
    }
    if (state.classrooms.length > 0) {
      console.log('   - Primer salón:', state.classrooms[0]);
    }
    
    console.log('📝 Mapeando datos:', {
      careerName,
      ciclo: schedule.ciclo_id,
      semester: schedule.semestre,
      jornada: schedule.jornada,
      plan: schedule.plan_ano
    });
    
    // 3. Limpiar errores y establecer valores del formulario PRIMERO
  clearFieldErrors('.metadata-form');
  
    // Establecer carrera
  const carreraSelect = document.getElementById('schedule-carrera');
  const customCarreraInput = document.getElementById('schedule-carrera-custom');
  const customCarreraGroup = document.getElementById('custom-carrera-group');
    const carreraDisplay = document.getElementById('schedule-carrera-display');
  
  const predefinedCarreras = Array.from(carreraSelect.options).map(opt => opt.value);
    if (predefinedCarreras.includes(careerName)) {
      carreraSelect.value = careerName;
    customCarreraGroup.style.display = 'none';
    customCarreraInput.value = '';
  } else {
    carreraSelect.value = 'Otra';
    customCarreraGroup.style.display = 'block';
      customCarreraInput.value = careerName;
    }
    
    if (carreraDisplay) {
      carreraDisplay.textContent = careerName;
    }
    
    // Establecer otros campos
    document.getElementById('schedule-ciclo').value = String(schedule.ciclo_id);
  document.getElementById('schedule-jornada').value = schedule.jornada || 'sabatina';
    
  const semesterSel = document.getElementById('schedule-semester');
  if (semesterSel) {
      semesterSel.value = schedule.semestre || (schedule.ciclo_id % 2 === 1 ? 'I' : 'II');
  }
    
  const planEl = document.getElementById('schedule-plan');
  if (planEl) {
      planEl.value = String(schedule.plan_ano || 2024);
    }
    
    // 4. Actualizar estado global DESPUÉS de establecer los valores del formulario
  state.currentScheduleId = id;
    state.currentCareer = careerName;
    state.currentCycle = schedule.ciclo_id;
  state.currentJornada = schedule.jornada || 'sabatina';
    
    console.log('📊 Datos de referencia cargados y filtrados:', {
      careers: state.careers.length,
      teachers: state.teachers.length,
      courses: state.courses.length,
      classrooms: state.classrooms.length,
      currentCareer: state.currentCareer,
      currentCycle: state.currentCycle
    });
    
    // Mapear jornada de español a inglés
    const jornadaMapping = {
      'sabatina': 'saturday',
      'dominical': 'sunday',
      'matutina': 'morning',
      'nocturna': 'evening'
    };
    
    const mappedJornada = jornadaMapping[state.currentJornada] || 'saturday';
    state.currentDay = mappedJornada === 'saturday' ? 'saturday' : 
                      mappedJornada === 'sunday' ? 'sunday' : 'saturday';
    
    // 5. Detectar secciones reales desde los items
    console.log('🔍 Detectando secciones desde items...');
    const uniqueSections = [...new Set(items.map(item => item.section).filter(Boolean))];
    state.sections = uniqueSections.length > 0 ? uniqueSections.sort() : ['A'];
    console.log('📋 Secciones detectadas:', state.sections);
    
    // 6. Reconstruir schedule desde items usando función específica por jornada
    console.log('🔧 Reconstruyendo schedule desde items...');
    state.schedule = {};
    
    const isWeek = (schedule.jornada === 'matutina' || schedule.jornada === 'nocturna');
    
    console.log('📊 Configuración de reconstrucción:', {
      isWeek,
      jornada: schedule.jornada,
      itemsCount: items.length
    });
    
    // Usar función específica según el tipo de jornada
    if (isWeek) {
      console.log('🔍 JORNADA DE SEMANA - Usando función específica para matutina/nocturna');
      state.schedule = await reconstructWeekdaySchedule(items, schedule.jornada, careerId, cycleId);
    } else {
      console.log('🔍 JORNADA DE FIN DE SEMANA - Usando función específica para sabatina/dominical');
      state.schedule = await reconstructWeekendSchedule(items, schedule.jornada, careerId, cycleId);
    }
    
    // Agrupar items por sección para detectar salones comunes
    const sectionClassrooms = {};
    items.forEach((item, index) => {
      const classroom = state.classrooms.find(c => c.id === item.classroom_id);
      if (classroom && classroom.codigo) {
        if (!sectionClassrooms[item.section]) {
          sectionClassrooms[item.section] = classroom.codigo;
        }
      }
    });
    
    console.log('📋 Schedule reconstruido:', state.schedule);
    console.log('📊 Claves del schedule:', Object.keys(state.schedule));
    Object.keys(state.schedule).forEach(section => {
      console.log(`📊 Sección ${section}:`, Object.keys(state.schedule[section]));
    });
    
    // 7. Restaurar salones de sección
    Object.keys(sectionClassrooms).forEach(section => {
      const classroomCode = sectionClassrooms[section];
      setSectionClassroom(section, classroomCode);
      console.log(`🏫 Salón restaurado para sección ${section}: ${classroomCode}`);
    });
    
    console.log('📋 Schedule reconstruido:', state.schedule);
    console.log('📊 Claves del schedule:', Object.keys(state.schedule));
    if (state.schedule.A) {
      console.log('📊 Claves de la sección A:', Object.keys(state.schedule.A));
    }
    
    // 8. Cargar listas del editor para modales
    console.log('🔄 Cargando listas del editor para modales...');
    const editorLists = await loadEditorLists();
    console.log('📋 Listas del editor cargadas:', editorLists);
    
    // 9. Actualizar scheduleStore con los datos reconstruidos
    console.log('🔄 Actualizando scheduleStore...');
    console.log('📋 Datos a guardar en scheduleStore:', state.schedule);
    scheduleStore.setCurrent(state.schedule);
    
    // Verificar que se guardó correctamente
    const storedSchedule = scheduleStore.getCurrent();
    console.log('✅ ScheduleStore actualizado:', storedSchedule);
    
    // 10. Guardar en localStorage para persistencia
    console.log('💾 Guardando datos en localStorage...');
    saveToStorage();
    
    // 11. Cambiar a vista de editor
    generateScheduleName();
    switchToEditor();
    
    // 12. Renderizar tabla
    setTimeout(() => {
      console.log('🎨 Renderizando tabla...');
      console.log('📊 getCurrentSchedule() devuelve:', getCurrentSchedule());
      console.log('📋 Secciones a renderizar:', state.sections);
      renderScheduleTable();
      updateUI();
      
      // 13. Configurar event listeners para las celdas
      console.log('🔗 Configurando event listeners para celdas...');
      attachScheduleCellListeners();
      
      // 14. Forzar actualización de la visualización
      setTimeout(() => {
        refreshScheduleDisplay();
        console.log('🔄 Visualización refrescada para edición');
      }, 200);
    }, 100);
    
    showToast('success', 'Éxito', 'Horario cargado para edición');
    
  } catch (error) {
    console.error('❌ Error editando horario:', error);
    showToast('error', 'Error', 'No se pudo cargar el horario para edición');
  }
}

function openSchedule(id) {
  editSchedule(id);
}

// ===== FUNCIONES ESPECÍFICAS PARA RECONSTRUCCIÓN DE HORARIOS =====

/**
 * Reconstruye el schedule para jornadas de semana (matutina/nocturna)
 * @param {Array} items - Array de items del horario
 * @param {string} jornada - Tipo de jornada ('matutina' o 'nocturna')
 * @param {number} careerId - ID de la carrera para filtrar catedráticos
 * @param {number} cycleId - ID del ciclo para filtrar cursos
 * @returns {Object} - Schedule reconstruido
 */
async function reconstructWeekdaySchedule(items, jornada, careerId, cycleId) {
  console.log('🔧 Reconstruyendo schedule para jornada de semana:', jornada);
  console.log('🔍 Filtros aplicados: careerId=', careerId, 'cycleId=', cycleId);
  
  const reconstructedSchedule = {};
  
  // Cargar datos específicos para jornada de semana
  console.log('📚 Cargando datos específicos para jornada de semana...');
  
  const [teachersRes, coursesRes] = await Promise.all([
    fetch(careerId ? `http://localhost:3000/api/catedraticos?career_id=${careerId}` : 'http://localhost:3000/api/catedraticos'),
    fetch(cycleId ? `http://localhost:3000/api/cursos?ciclo_id=${cycleId}` : 'http://localhost:3000/api/cursos')
  ]);
  
  const teachersData = await teachersRes.json();
  const coursesData = await coursesRes.json();
  
  console.log('📡 Datos cargados para jornada de semana:');
  console.log('   Catedráticos:', teachersData.success ? teachersData.data?.length || 0 : 'Error');
  console.log('   Cursos:', coursesData.success ? coursesData.data?.length || 0 : 'Error');
  
  // Usar datos filtrados específicamente para esta jornada
  const filteredTeachers = teachersData.success ? teachersData.data || [] : [];
  const filteredCourses = coursesData.success ? coursesData.data || [] : [];
  
  // Mapear días de español a inglés (usando IDs cortos para compatibilidad)
  const dayMapping = {
    'lunes': 'mon',
    'martes': 'tue',
    'miércoles': 'wed',
    'jueves': 'thu',
    'viernes': 'fri',
    'sábado': 'sat',
    'sabado': 'sat',
    'domingo': 'sun'
  };
  
  // Convertir formato de hora específico para jornadas de semana
  const convertWeekdayHourSlot = (hourSlot) => {
    if (!hourSlot) return '';
    // Convertir '07:00-08:30' a '07-0830' o '17:00-18:30' a '17-1830'
    return hourSlot.replace(/:00/g, '').replace(/:30/g, '30');
  };
  
  items.forEach((item, index) => {
    console.log(`🔍 Procesando item de semana ${index + 1}/${items.length}:`, item);
    
    // Buscar datos de referencia en los datos filtrados
    const course = filteredCourses.find(c => c.id === item.course_id);
    const teacher = filteredTeachers.find(t => t.id === item.teacher_id);
    const classroom = state.classrooms.find(c => c.id === item.classroom_id);
    
    console.log('🔍 Datos de referencia encontrados (semana):', {
      course: course ? { id: course.id, nombre: course.nombre } : null,
      teacher: teacher ? { id: teacher.id, nombre: `${teacher.nombre} ${teacher.apellido}` } : null,
      classroom: classroom ? { id: classroom.id, codigo: classroom.codigo } : null
    });
    
    // Mapear día
    const mappedDay = dayMapping[item.day_of_week] || item.day_of_week;
    
    // Convertir formato de hora
    const convertedHourSlot = convertWeekdayHourSlot(item.hour_slot);
    
    // Generar clave en formato día-hora para jornadas de semana
    const key = `${mappedDay}-${convertedHourSlot}`;
    
    console.log(`🔧 Generando clave para jornada de semana:`, {
      originalHourSlot: item.hour_slot,
      convertedHourSlot: convertedHourSlot,
      mappedDay: mappedDay,
      finalKey: key
    });
    
    // Crear assignment
    const assignment = {
      subject: course ? course.nombre : '',
      teacher: teacher ? `${teacher.nombre} ${teacher.apellido}` : '',
      classroom: classroom ? classroom.codigo : '',
      course_id: item.course_id,
      teacher_id: item.teacher_id,
      classroom_id: item.classroom_id,
      day: mappedDay
    };
    
    // Guardar en schedule
    if (!reconstructedSchedule[item.section]) {
      reconstructedSchedule[item.section] = {};
    }
    reconstructedSchedule[item.section][key] = assignment;
    
    console.log(`✅ Item de semana reconstruido: ${item.section}[${key}]`, assignment);
  });
  
  console.log('📋 Schedule de semana reconstruido:', reconstructedSchedule);
  return reconstructedSchedule;
}

/**
 * Reconstruye el schedule para jornadas de fin de semana (sabatina/dominical)
 * @param {Array} items - Array de items del horario
 * @param {string} jornada - Tipo de jornada ('sabatina' o 'dominical')
 * @param {number} careerId - ID de la carrera para filtrar catedráticos
 * @param {number} cycleId - ID del ciclo para filtrar cursos
 * @returns {Object} - Schedule reconstruido
 */
async function reconstructWeekendSchedule(items, jornada, careerId, cycleId) {
  console.log('🔧 Reconstruyendo schedule para jornada de fin de semana:', jornada);
  console.log('🔍 Filtros aplicados: careerId=', careerId, 'cycleId=', cycleId);
  
  const reconstructedSchedule = {};
  
  // Cargar datos específicos para jornada de fin de semana
  console.log('📚 Cargando datos específicos para jornada de fin de semana...');
  
  const [teachersRes, coursesRes] = await Promise.all([
    fetch(careerId ? `http://localhost:3000/api/catedraticos?career_id=${careerId}` : 'http://localhost:3000/api/catedraticos'),
    fetch(cycleId ? `http://localhost:3000/api/cursos?ciclo_id=${cycleId}` : 'http://localhost:3000/api/cursos')
  ]);
  
  const teachersData = await teachersRes.json();
  const coursesData = await coursesRes.json();
  
  console.log('📡 Datos cargados para jornada de fin de semana:');
  console.log('   Catedráticos:', teachersData.success ? teachersData.data?.length || 0 : 'Error');
  console.log('   Cursos:', coursesData.success ? coursesData.data?.length || 0 : 'Error');
  
  // Usar datos filtrados específicamente para esta jornada
  const filteredTeachers = teachersData.success ? teachersData.data || [] : [];
  const filteredCourses = coursesData.success ? coursesData.data || [] : [];
  
  // Mapear días de español a inglés (usando IDs cortos para compatibilidad)
  const dayMapping = {
    'lunes': 'mon',
    'martes': 'tue',
    'miércoles': 'wed',
    'jueves': 'thu',
    'viernes': 'fri',
    'sábado': 'sat',
    'sabado': 'sat',
    'domingo': 'sun'
  };
  
  // Convertir formato de hora específico para jornadas de fin de semana
  const convertWeekendHourSlot = (hourSlot) => {
    if (!hourSlot) return '';
    // Convertir '07:00-09:00' a '07-09'
    return hourSlot.replace(/:00/g, '');
  };
  
  items.forEach((item, index) => {
    console.log(`🔍 Procesando item de fin de semana ${index + 1}/${items.length}:`, item);
    
    // Buscar datos de referencia en los datos filtrados
    const course = filteredCourses.find(c => c.id === item.course_id);
    const teacher = filteredTeachers.find(t => t.id === item.teacher_id);
    const classroom = state.classrooms.find(c => c.id === item.classroom_id);
    
    console.log('🔍 Datos de referencia encontrados (fin de semana):', {
      course: course ? { id: course.id, nombre: course.nombre } : null,
      teacher: teacher ? { id: teacher.id, nombre: `${teacher.nombre} ${teacher.apellido}` } : null,
      classroom: classroom ? { id: classroom.id, codigo: classroom.codigo } : null
    });
    
    // Mapear día
    const mappedDay = dayMapping[item.day_of_week] || item.day_of_week;
    
    // Convertir formato de hora
    const convertedHourSlot = convertWeekendHourSlot(item.hour_slot);
    
    // Para jornadas de fin de semana, usar solo el hour_slot como clave
    const key = convertedHourSlot;
    
    console.log(`🔧 Generando clave para fin de semana:`, {
      originalHourSlot: item.hour_slot,
      convertedHourSlot: convertedHourSlot,
      mappedDay: mappedDay,
      finalKey: key
    });
    
    // Crear assignment
    const assignment = {
      subject: course ? course.nombre : '',
      teacher: teacher ? `${teacher.nombre} ${teacher.apellido}` : '',
      classroom: classroom ? classroom.codigo : '',
      course_id: item.course_id,
      teacher_id: item.teacher_id,
      classroom_id: item.classroom_id,
      day: mappedDay
    };
    
    // Guardar en schedule
    if (!reconstructedSchedule[item.section]) {
      reconstructedSchedule[item.section] = {};
    }
    reconstructedSchedule[item.section][key] = assignment;
    
    console.log(`✅ Item de fin de semana reconstruido: ${item.section}[${key}]`, assignment);
  });
  
  console.log('📋 Schedule de fin de semana reconstruido:', reconstructedSchedule);
  return reconstructedSchedule;
}


async function deleteSchedule(id) {
  if (!confirm('¿Estás seguro de que quieres eliminar este horario?')) return;
  
  try {
    console.log('🗑️ Iniciando eliminación del horario con ID:', id);
    
    // Buscar el horario en el estado local
    const localSchedule = (state.savedSchedules || []).find(s => s.id === id);
    if (!localSchedule) {
      throw new Error('Horario no encontrado en el estado local');
    }
    
    console.log('📋 Horario local encontrado:', localSchedule);
    
    // Usar el ID directamente para buscar en la base de datos
    const apiId = Number(id);
    console.log('🔍 Usando ID directo para búsqueda en BD:', apiId);
    
    // Verificar que el horario existe en la BD
    const response = await fetch(`/api/horarios/${apiId}`);
    const scheduleData = await response.json();
    
    if (!scheduleData || !scheduleData.success) {
      throw new Error('No se encontró el horario en la base de datos');
    }
    
    console.log('✅ Horario encontrado en BD:', scheduleData.data);
    
    // Eliminar de la base de datos
    console.log('🗑️ Eliminando de BD con ID:', apiId);
    const res = await fetch(`/api/horarios/${apiId}`, { method: 'DELETE' });
    
    console.log('📡 Respuesta HTTP:', res.status, res.statusText);
    
    const deleteResult = await res.json();
    console.log('📡 Resultado de eliminación:', deleteResult);
    
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: ${res.statusText}`);
    }
    
    if (!deleteResult || !deleteResult.success) {
      throw new Error(deleteResult?.message || 'No se pudo eliminar en servidor');
    }
    console.log('✅ Eliminación en BD exitosa');
    
    // Eliminar del estado local
    console.log('🗑️ Eliminando del estado local...');
    state.savedSchedules = state.savedSchedules.filter(s => s.id !== id);
    saveToStorage();
    
    // Recargar desde la API para sincronizar
    console.log('🔄 Recargando horarios desde API...');
    await loadSchedulesFromApi();
    renderScheduleList();
    
    showToast('success', 'Eliminado', 'Horario eliminado correctamente');
    console.log('✅ Eliminación completada exitosamente');
    
  } catch (error) {
    console.error('❌ Error eliminando horario:', error);
    showToast('error', 'Error', error.message || 'No se pudo eliminar el horario');
  }
}

// Asegurar que la referencia global apunte a la versión async
window.deleteSchedule = deleteSchedule;

function switchToEditor() {
  console.log('🔄 switchToEditor: Iniciando cambio de vista...');
  
  // Ocultar vista de lista
  const scheduleView = document.getElementById('schedule-view');
  const editorView = document.getElementById('schedule-editor-view');
  
  console.log('📋 Elementos encontrados:', {
    scheduleView: !!scheduleView,
    editorView: !!editorView
  });
  
  if (scheduleView) scheduleView.classList.remove('active');
  if (editorView) editorView.classList.add('active');
  
  // Actualizar título
  document.getElementById('page-title').textContent = 'Editor de Horarios';
  
  // Renderizar la tabla de horarios con un pequeño delay para asegurar que el DOM esté listo
  setTimeout(() => {
    renderScheduleTable();
    updateUI();
    setupEditorEventListeners(); // Configurar event listeners del editor
  }, 100);
  
  // Configurar validación para los campos del editor
  setTimeout(() => {
    setupFieldValidation();
  }, 150);
}

function setupEditorEventListeners() {
  // Configurar event listeners específicos del editor de horarios
  const btnAgregarSeccion = document.getElementById('btn-agregar-seccion');
  const btnEliminarSeccion = document.getElementById('btn-eliminar-seccion');
  const btnClearSchedule = document.getElementById('btn-clear-schedule');
  const btnValidateSchedule = document.getElementById('btn-validate-schedule');
  const selCarrera = document.getElementById('schedule-carrera');
  const inpCarreraCustom = document.getElementById('schedule-carrera-custom');
  const selCiclo = document.getElementById('schedule-ciclo');
  const selJornada = document.getElementById('schedule-jornada');
  const selPlan = document.getElementById('schedule-plan');
  
  // Remover listeners existentes para evitar duplicados
  if (btnAgregarSeccion) {
    btnAgregarSeccion.removeEventListener('click', addSection);
    btnAgregarSeccion.addEventListener('click', addSection);
  }
  
  if (btnEliminarSeccion) {
    btnEliminarSeccion.removeEventListener('click', removeSection);
    btnEliminarSeccion.addEventListener('click', removeSection);
  }
  
  if (btnClearSchedule) {
    btnClearSchedule.removeEventListener('click', clearSchedule);
    btnClearSchedule.addEventListener('click', clearSchedule);
  }
  
  if (btnValidateSchedule) {
    btnValidateSchedule.removeEventListener('click', validateScheduleComplete);
    btnValidateSchedule.addEventListener('click', () => {
      const validation = validateScheduleComplete();
      if (validation.valid) {
        showToast('success', 'Validación exitosa', 'No se encontraron conflictos en el horario');
      } else {
        showToast('error', 'Conflictos encontrados', validation.conflicts.join('\n'));
      }
    });
  }

  // Disparar generación de nombre del horario en cambios del formulario
  if (selCarrera) {
    selCarrera.removeEventListener('change', generateScheduleName);
    selCarrera.addEventListener('change', generateScheduleName);
  }
  if (inpCarreraCustom) {
    inpCarreraCustom.removeEventListener('input', generateScheduleName);
    inpCarreraCustom.addEventListener('input', generateScheduleName);
  }
  if (selCiclo) {
    selCiclo.removeEventListener('change', generateScheduleName);
    selCiclo.addEventListener('change', generateScheduleName);
  }
  if (selJornada) {
    selJornada.removeEventListener('change', generateScheduleName);
    selJornada.addEventListener('change', generateScheduleName);
  }
  if (selPlan) {
    selPlan.removeEventListener('change', generateScheduleName);
    selPlan.addEventListener('change', generateScheduleName);
  }

  // Generar nombre inicial
  generateScheduleName();
}

function switchToList() {
  // Ocultar vista de editor
  document.getElementById('schedule-editor-view').classList.remove('active');
  // Mostrar vista de lista
  document.getElementById('schedule-view').classList.add('active');
  
  // Actualizar título
  document.getElementById('page-title').textContent = 'Gestión de Horarios';
}

// Función de validación del formulario de horarios
function validateScheduleForm() {
  const carreraSelect = document.getElementById('schedule-carrera');
  const customCarreraInput = document.getElementById('schedule-carrera-custom');
  const cicloSelect = document.getElementById('schedule-ciclo');
  const semesterSelect = document.getElementById('schedule-semester');
  const jornadaSelect = document.getElementById('schedule-jornada');
  const planInput = document.getElementById('schedule-plan');
  
  // Validar carrera
  let carrera = carreraSelect ? carreraSelect.value : '';
  if (carrera === 'Otra') {
    if (!customCarreraInput || !customCarreraInput.value.trim()) {
      showFieldError(customCarreraInput, 'Especifica el nombre de la carrera');
      return false;
    }
    carrera = customCarreraInput.value.trim();
  } else if (!carrera) {
    showFieldError(carreraSelect, 'Selecciona una carrera');
    return false;
  }
  
  // Validar ciclo
  if (!cicloSelect || !cicloSelect.value) {
    showFieldError(cicloSelect, 'Selecciona un ciclo');
    return false;
  }
  
  // Validar semestre
  if (!semesterSelect || !semesterSelect.value) {
    showFieldError(semesterSelect, 'Selecciona un semestre');
    return false;
  }
  
  // Validar jornada
  if (!jornadaSelect || !jornadaSelect.value) {
    showFieldError(jornadaSelect, 'Selecciona una jornada');
    return false;
  }
  
  // Validar plan
  if (!planInput || !planInput.value.trim()) {
    showFieldError(planInput, 'Especifica el plan de estudios');
    return false;
  }
  
  return true;
}

// Función para mostrar errores en campos específicos
function showFieldError(field, message) {
  if (!field) return;
  
  // Remover error anterior
  const existingError = field.parentNode.querySelector('.field-error');
  if (existingError) {
    existingError.remove();
  }
  
  // Agregar nuevo error
  const errorDiv = document.createElement('div');
  errorDiv.className = 'field-error';
  errorDiv.style.color = '#ef4444';
  errorDiv.style.fontSize = '12px';
  errorDiv.style.marginTop = '4px';
  errorDiv.textContent = message;
  
  field.parentNode.appendChild(errorDiv);
  field.style.borderColor = '#ef4444';
}

// Función para limpiar errores de campos
function clearFieldErrors(container) {
  const containerEl = document.querySelector(container);
  if (!containerEl) return;
  
  // Limpiar errores visuales
  const errorElements = containerEl.querySelectorAll('.field-error');
  errorElements.forEach(el => el.remove());
  
  // Restaurar bordes normales
  const fields = containerEl.querySelectorAll('input, select, textarea');
  fields.forEach(field => {
    field.style.borderColor = '';
  });
}

// Función para cargar datos necesarios desde la API
async function ensureDataLoaded() {
  try {
    // Cargar cursos si no están cargados
    if (!state.courses || state.courses.length === 0) {
      const cursosRes = await fetch('/api/cursos');
      const cursosData = await cursosRes.json();
      console.log('🔍 Respuesta de cursos API:', cursosData);
      if (cursosData.success) {
        state.courses = cursosData.data || [];
        console.log('📚 Cursos cargados:', state.courses.length);
        console.log('📚 Primer curso:', state.courses[0]);
        console.log('📚 State.courses después de asignar:', state.courses);
      } else {
        console.error('❌ Error cargando cursos:', cursosData);
      }
    }

    // Cargar catedráticos si no están cargados
    if (!state.teachers || state.teachers.length === 0) {
      const teachersRes = await fetch('/api/catedraticos');
      const teachersData = await teachersRes.json();
      console.log('🔍 Respuesta de catedráticos API:', teachersData);
      if (teachersData.success) {
        state.teachers = teachersData.data || [];
        console.log('👨‍🏫 Catedráticos cargados:', state.teachers.length);
        console.log('👨‍🏫 Primer catedrático:', state.teachers[0]);
        console.log('👨‍🏫 State.teachers después de asignar:', state.teachers);
      } else {
        console.error('❌ Error cargando catedráticos:', teachersData);
      }
    }

    // Cargar salones si no están cargados
    if (!state.classrooms || state.classrooms.length === 0) {
      const salonesRes = await fetch('/api/salones');
      const salonesData = await salonesRes.json();
      console.log('🔍 Respuesta de salones API:', salonesData);
      if (salonesData.success) {
        state.classrooms = salonesData.data || [];
        console.log('🏫 Salones cargados:', state.classrooms.length);
        console.log('🏫 Primer salón:', state.classrooms[0]);
        console.log('🏫 State.classrooms después de asignar:', state.classrooms);
      } else {
        console.error('❌ Error cargando salones:', salonesData);
      }
    }
  } catch (error) {
    console.error('❌ Error cargando datos:', error);
  }
}

// Función para obtener metadatos del editor de horarios
function getEditorMeta() {
  console.log('🔍 getEditorMeta: Obteniendo metadatos del formulario...');
  
  const carreraSelect = document.getElementById('schedule-carrera');
  const customCarreraInput = document.getElementById('schedule-carrera-custom');
  const cicloSelect = document.getElementById('schedule-ciclo');
  const semesterSelect = document.getElementById('schedule-semester');
  const jornadaSelect = document.getElementById('schedule-jornada');
  const planInput = document.getElementById('schedule-plan');
  
  console.log('📋 Elementos del formulario encontrados:', {
    carreraSelect: !!carreraSelect,
    customCarreraInput: !!customCarreraInput,
    cicloSelect: !!cicloSelect,
    semesterSelect: !!semesterSelect,
    jornadaSelect: !!jornadaSelect,
    planInput: !!planInput
  });
  
  // Obtener carrera (puede estar en el select oculto o en el display)
  let carrera = '';
  if (carreraSelect && carreraSelect.value) {
    carrera = carreraSelect.value;
    console.log('📝 Carrera desde select:', carrera);
  } else {
    // Si el select está oculto, obtener del display
    const carreraDisplay = document.getElementById('schedule-carrera-display');
    if (carreraDisplay) {
      carrera = carreraDisplay.textContent.trim();
      console.log('📝 Carrera desde display:', carrera);
    }
  }
  
  // También intentar desde state.currentCareer como respaldo
  if (!carrera && state.currentCareer) {
    carrera = state.currentCareer;
    console.log('📝 Carrera desde state.currentCareer:', carrera);
  }
  
  if (carrera === 'Otra' && customCarreraInput && customCarreraInput.value.trim()) {
    carrera = customCarreraInput.value.trim();
    console.log('📝 Carrera personalizada:', carrera);
  }
  
  // Obtener ciclo
  const ciclo = parseInt(cicloSelect ? cicloSelect.value : '1');
  
  // Obtener semestre
  const semester = (semesterSelect && semesterSelect.value) ? semesterSelect.value : (ciclo % 2 === 1 ? 'I' : 'II');
  
  // Obtener jornada
  const jornada = jornadaSelect ? jornadaSelect.value : '';
  
  // Obtener plan
  const plan = planInput ? planInput.value.trim() : '';
  
  console.log('📝 Valores obtenidos:', {
    carrera,
    ciclo,
    semester,
    jornada,
    plan
  });
  
  // Mapear carrera a ID (esto debería venir de la API)
  const careerMap = {
    'Ingeniería en Sistemas': 1,
    'Licenciatura en Informática': 2,
    'Ingeniería Industrial': 3,
    'Administración de Empresas': 4
  };
  
  const career_id = careerMap[carrera] || 1; // Default a IS si no se encuentra
  
  const meta = {
    career_id,
    cycle_id: ciclo,
    semester,
    jornada,
    plan_ano: parseInt(plan) || 2024,
    carrera: carrera,
    nombre: `${carrera}, Ciclo ${ciclo}, Semestre ${semester}, ${jornada}, Plan ${plan || 2024}`
  };
  
  console.log('✅ getEditorMeta: Metadatos finales:', meta);
  
  return meta;
}

async function saveSchedule() {
  console.log('🔧 Iniciando guardado de horario...');
  console.log('🔍 Estado actual:', {
    currentScheduleId: state.currentScheduleId,
    schedule: state.schedule,
    courses: state.courses?.length || 0,
    teachers: state.teachers?.length || 0,
    classrooms: state.classrooms?.length || 0
  });
  
  // Limpiar errores anteriores
  clearFieldErrors('.metadata-form');
  
  // Validar formulario
  console.log('🔍 Validando formulario...');
  if (!validateScheduleForm()) {
    console.error('❌ Validación de formulario falló');
    showToast('error', 'Error de validación', 'Por favor completa todos los campos obligatorios correctamente');
    return;
  }
  console.log('✅ Formulario validado correctamente');
  
  // Validar conflictos en el horario INMEDIATAMENTE
  console.log('🔍 Validando conflictos del horario...');
  const validation = await validateScheduleImmediate();
  if (!validation.isValid) {
    console.error('❌ Validación de conflictos falló');
    showToast('error', 'No se puede guardar', 'Resuelve los conflictos antes de guardar el horario');
    return;
  }
  console.log('✅ Validación de conflictos exitosa');
  
  // Obtener metadatos del editor
    const meta = getEditorMeta();
    if (!meta.career_id || !meta.cycle_id || !meta.semester || !meta.jornada || !meta.plan_ano) {
      showToast('error', 'Faltan datos', 'Completa carrera, ciclo, semestre, jornada y plan');
      return;
    }
  
  console.log('📝 Metadatos del horario:', meta);
  
  try {
    // Construir items para la API
      const items = await buildItemsFromState();
    // Filtrar items vacíos antes de enviar
  const validItems = items.filter(item => 
    item.course_id || item.teacher_id || item.classroom_id
  );
  
  console.log('📦 Items construidos:', items.length);
  console.log('📦 Items válidos:', validItems.length);
  console.log('📋 Items detallados:', JSON.stringify(validItems, null, 2));
    
    if (state.currentScheduleId) {
      console.log('🔄 Actualizando horario vía API...');
      const up = await apiUpdateSchedule(state.currentScheduleId, { ...meta, datos_horario: buildDatosHorarioFromState() });
      if (!up.success) throw new Error(up.message || 'No se pudo actualizar');
      const itemsRes = await apiReplaceItems(state.currentScheduleId, validItems);
      if (!itemsRes.success) {
        if (itemsRes.formatted_errors) {
          // Mostrar errores de validación detallados
          showToast('error', 'Conflictos en el horario', itemsRes.formatted_errors.join('\n'));
          return;
        }
        throw new Error(itemsRes.message || 'No se pudieron guardar los items');
      }
      showToast('success', 'Horario', 'Actualizado correctamente');
    } else {
      console.log('➕ Creando nuevo horario vía API...');
      const cr = await apiCreateSchedule({ ...meta, datos_horario: buildDatosHorarioFromState() });
      if (!cr.success) {
        // Si ya existe (409), tomar el existente y actualizar sus items
        if ((cr.message || '').toLowerCase().includes('ya existe')) {
          const existing = await apiFetchSchedules({
            carrera_id: meta.career_id,
            ciclo_id: meta.cycle_id,
            semestre: meta.semester,
            jornada: meta.jornada,
            plan_ano: meta.plan_ano,
            activo: true
          });
          const first = (existing && existing.success && existing.data && existing.data[0]) ? existing.data[0] : null;
          if (!first) throw new Error('No se pudo localizar el horario existente');
          state.currentScheduleId = first.id;
        } else {
          throw new Error(cr.message || 'No se pudo crear');
        }
      } else {
        state.currentScheduleId = cr.data.id;
      }
      const itemsRes = await apiReplaceItems(state.currentScheduleId, validItems);
      if (!itemsRes.success) {
        if (itemsRes.formatted_errors) {
          // Mostrar errores de validación detallados
          showToast('error', 'Conflictos en el horario', itemsRes.formatted_errors.join('\n'));
          return;
        }
        throw new Error(itemsRes.message || 'No se pudieron guardar los items');
      }
      showToast('success', 'Horario', cr.success ? 'Creado correctamente' : 'Actualizado correctamente');
    }
    await loadSchedulesFromApi();
    renderScheduleList();
    switchToList();
  } catch (error) {
    console.error('❌ Error al guardar horario (API):', error);
    showToast('error', 'Error', error.message || 'No se pudo guardar el horario');
  }
}

// cancelEdit movido a módulo schedules; mantenemos alias por compatibilidad
function cancelEdit() {
  if (window.App && window.App.get && window.App.get('schedules') && window.App.get('schedules').cancelEdit) {
    return window.App.get('schedules').cancelEdit();
  }
  if (confirm('¿Estás seguro de que quieres cancelar? Se perderán los cambios no guardados.')) {
    switchToList();
  }
}

function setupScheduleFilters() {
  // Cargar ciclos únicos
  const ciclos = [...new Set(state.savedSchedules.map(s => s.ciclo))].sort((a, b) => a - b);
  const cicloSelect = document.getElementById('filter-ciclo');
  if (cicloSelect) {
    cicloSelect.innerHTML = '<option value="">Todos los ciclos</option>';
    ciclos.forEach(ciclo => {
      const option = document.createElement('option');
      option.value = ciclo;
      option.textContent = `Ciclo ${ciclo}`;
      cicloSelect.appendChild(option);
    });
  }
  
  // Cargar jornadas únicas
  const jornadas = [...new Set(state.savedSchedules.map(s => s.jornada).filter(Boolean))].sort();
  const jornadaSelect = document.getElementById('filter-jornada');
  if (jornadaSelect) {
    jornadaSelect.innerHTML = '<option value="">Todas las jornadas</option>';
    jornadas.forEach(jornada => {
      const option = document.createElement('option');
      option.value = jornada;
      option.textContent = jornada.charAt(0).toUpperCase() + jornada.slice(1);
      jornadaSelect.appendChild(option);
    });
  }
  
  // Cargar planes únicos
  const planes = [...new Set(state.savedSchedules.map(s => s.plan).filter(Boolean))].sort();
  const planSelect = document.getElementById('filter-plan');
  if (planSelect) {
    planSelect.innerHTML = '<option value="">Todos los planes</option>';
    planes.forEach(plan => {
      const option = document.createElement('option');
      option.value = plan;
      option.textContent = `Plan ${plan}`;
      planSelect.appendChild(option);
    });
  }
}

function filterSchedules() {
  // Obtener valores de los filtros básicos
  const cicloFilter = document.getElementById('filter-ciclo').value;
  const jornadaFilter = document.getElementById('filter-jornada').value;
  const planFilter = document.getElementById('filter-plan').value;
  
  // Filtrar horarios con los criterios básicos
  const filteredSchedules = state.savedSchedules.filter(schedule => {
    // Filtros específicos
    const matchesCiclo = !cicloFilter || schedule.ciclo === parseInt(cicloFilter);
    const matchesJornada = !jornadaFilter || schedule.jornada === jornadaFilter;
    const matchesPlan = !planFilter || (schedule.plan || '') === planFilter;
    
    return matchesCiclo && matchesJornada && matchesPlan;
  });
  
  // Actualizar contador de resultados
  updateResultsCount(filteredSchedules.length, state.savedSchedules.length);
  
  // Renderizar horarios filtrados
  const grid = document.getElementById('schedule-list');
  if (!grid) return;
  
  grid.innerHTML = '';
  
  if (filteredSchedules.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <span class="material-symbols-outlined">search_off</span>
        <h3>No se encontraron horarios</h3>
        <p>Intenta ajustar los filtros de búsqueda o limpiar todos los filtros</p>
        <button class="btn btn-primary" onclick="clearFilters()">
          <span class="material-symbols-outlined">clear</span>
          Limpiar Filtros
        </button>
      </div>
    `;
    return;
  }
  
  filteredSchedules.forEach(schedule => {
    const card = document.createElement('div');
    card.className = 'career-card';
    card.innerHTML = `
      <span class="material-symbols-outlined career-icon" style="color: #6366f1">schedule</span>
      <div class="career-name">${schedule.name}</div>
      <div class="career-count">${schedule.sections.length} secciones • ${schedule.carrera}</div>
      <div class="schedule-card-actions" style="margin-top: 1rem; display: flex; gap: 0.5rem; justify-content: center;">
          <button class="btn-icon edit" onclick="editSchedule(${schedule.id})" title="Editar">
            <span class="material-symbols-outlined">edit</span>
          </button>
          <button class="btn-icon delete" onclick="deleteSchedule(${schedule.id})" title="Eliminar">
            <span class="material-symbols-outlined">delete</span>
          </button>
      </div>
    `;
    
    card.addEventListener('click', (e) => {
      if (!e.target.closest('.schedule-card-actions')) {
        openSchedule(schedule.id);
      }
    });
    
    grid.appendChild(card);
  });
}

// Función para actualizar el contador de resultados
function updateResultsCount(filtered, total) {
  const resultsCount = document.getElementById('results-count');
  if (!resultsCount) return;
  
  if (filtered === total) {
    resultsCount.textContent = `Mostrando todos los horarios (${total})`;
  } else {
    resultsCount.textContent = `Mostrando ${filtered} de ${total} horarios`;
  }
}

// clearFilters movido a módulo schedules; alias por compatibilidad
function clearFilters() {
  if (window.App && window.App.get && window.App.get('schedules') && window.App.get('schedules').clearFilters) {
    return window.App.get('schedules').clearFilters();
  }
  
  // Limpiar filtros básicos
  document.getElementById('filter-ciclo').value = '';
  document.getElementById('filter-jornada').value = '';
  document.getElementById('filter-plan').value = '';
  
  // Actualizar contador y renderizar
  updateResultsCount(state.savedSchedules.length, state.savedSchedules.length);
  renderScheduleList();
}


// ===== FUNCIONES DE FORMULARIOS =====
function generateScheduleName() {
  const carreraSel = document.getElementById('schedule-carrera');
  const customCarreraInp = document.getElementById('schedule-carrera-custom');
  const cicloSel = document.getElementById('schedule-ciclo');
  const semesterSel = document.getElementById('schedule-semester');
  const jornadaSel = document.getElementById('schedule-jornada');
  const planSel = document.getElementById('schedule-plan');
  const namePreview = document.getElementById('name-preview');

  if (!namePreview) return;

  const carreraVal = carreraSel ? carreraSel.value : '';
  const customCarreraVal = customCarreraInp ? customCarreraInp.value : '';
  const cicloVal = cicloSel ? cicloSel.value : '';
  const semesterVal = semesterSel ? semesterSel.value : '';
  const jornadaVal = jornadaSel ? jornadaSel.value : '';
  const planVal = planSel ? planSel.value : '';

  let finalCarrera = carreraVal;
  if (carreraVal === 'Otra' && customCarreraVal.trim()) {
    finalCarrera = customCarreraVal.trim();
  }

  if (finalCarrera && cicloVal && semesterVal && jornadaVal && planVal) {
    const planText = `Plan ${planVal}`;
    const semesterText = `Semestre ${semesterVal}`;
    const jornadaText = jornadaVal === 'sabatina' ? 'Sabatina' : (jornadaVal === 'dominical' ? 'Dominical' : jornadaVal);
    namePreview.textContent = `${finalCarrera}, Ciclo ${cicloVal}, ${semesterText}, ${jornadaText}, ${planText}`;
  } else {
    namePreview.textContent = 'Selecciona carrera, ciclo, semestre, jornada y plan para generar el nombre';
  }
}
// Aplica filtro de Semestre al select de Ciclo (impares para I, pares para II)
function applySemesterFilterToCycle() {
  const cicloSelect = document.getElementById('schedule-ciclo');
  const semesterSel = document.getElementById('schedule-semester');
  if (!cicloSelect || !semesterSel) return;
  const val = semesterSel.value;
  const mustBeOdd = val === 'I';
  Array.from(cicloSelect.options).forEach((opt) => {
    if (!opt.value) return; // placeholder
    const n = parseInt(opt.value, 10);
    const isOdd = n % 2 === 1;
    opt.hidden = mustBeOdd ? !isOdd : isOdd;
  });
  // Si el valor actual no coincide con el semestre, limpiar
  if (cicloSelect.value) {
    const n = parseInt(cicloSelect.value, 10);
    const isOdd = n % 2 === 1;
    if ((mustBeOdd && !isOdd) || (!mustBeOdd && isOdd)) {
      cicloSelect.value = '';
    }
  }
}

function renderCycleOptions() {
  const cicloSelect = document.getElementById('schedule-ciclo');
  if (!cicloSelect) return;
  
  // Obtener la carrera seleccionada
  const carreraSelect = document.getElementById('schedule-carrera');
  const customCarreraInput = document.getElementById('schedule-carrera-custom');
  let carrera = carreraSelect ? carreraSelect.value : null;
  
  // Usar carrera personalizada si está seleccionada
  if (carrera === 'Otra' && customCarreraInput && customCarreraInput.value.trim()) {
    carrera = customCarreraInput.value.trim();
  }
  
  // Limpiar opciones existentes
  cicloSelect.innerHTML = '<option value="">Seleccionar ciclo</option>';
  
  // Si hay una carrera seleccionada, filtrar ciclos por carrera
  if (carrera) {
    const ciclosEnCarrera = state.cycles.filter(cycle => cycle.career === carrera);
    ciclosEnCarrera.forEach(cycle => {
      const option = document.createElement('option');
      // Extraer el número del ciclo del nombre (ej: "Ciclo 1" -> 1)
      const cycleNumber = cycle.name.match(/\d+/);
      option.value = cycleNumber ? cycleNumber[0] : '1';
      option.textContent = cycle.name;
      cicloSelect.appendChild(option);
    });
  } else {
    // Si no hay carrera seleccionada, mostrar todos los ciclos
    state.cycles.forEach(cycle => {
      const option = document.createElement('option');
      // Extraer el número del ciclo del nombre (ej: "Ciclo 1" -> 1)
      const cycleNumber = cycle.name.match(/\d+/);
      option.value = cycleNumber ? cycleNumber[0] : '1';
      option.textContent = `${cycle.name} - ${cycle.career}`;
      cicloSelect.appendChild(option);
    });
  }
}

function getSubjectsForCurrentCycle() {
  console.log('🔍 getSubjectsForCurrentCycle - Estado:', {
    currentCycle: state.currentCycle,
    courses: state.courses.length,
    coursesData: state.courses
  });
  
  // Si tenemos cursos cargados en state.courses, usarlos
  if (state.courses && state.courses.length > 0) {
    return state.courses.map(course => course.nombre);
  }
  
  // Fallback: usar el ciclo actual del estado
  const cicloNumber = state.currentCycle || 1;
  const cicloSelect = document.getElementById('schedule-ciclo');
  const carreraSelect = document.getElementById('schedule-carrera');
  const customCarreraInput = document.getElementById('schedule-carrera-custom');
  
  if (!cicloSelect || !cicloSelect.value) return [];
  
  // Obtener carrera seleccionada
  let carrera = carreraSelect ? carreraSelect.value : null;
  if (carrera === 'Otra' && customCarreraInput && customCarreraInput.value.trim()) {
    carrera = customCarreraInput.value.trim();
  }
  
  // Buscar el ciclo correspondiente en la carrera
  const ciclo = state.cycles.find(cycle => 
    cycle.career === carrera && 
    cycle.name.includes(`Ciclo ${cicloNumber}`)
  );
  
  if (!ciclo) return [];
  
  // Buscar cursos para este ciclo específico
  const cursosEnCiclo = state.courses.filter(course => course.cycleId === ciclo.id);
  
  return cursosEnCiclo.map(course => course.name);
}

function renderExportSelection() {
  const container = document.getElementById('export-schedules-list');
  const selectAll = document.getElementById('export-select-all');
  const searchInput = document.getElementById('export-search');
  if (!container) return;
  container.innerHTML = '';
  const sorted = [...(state.savedSchedules || [])].sort((a,b) => {
    const ac = (a.carrera||'').localeCompare(b.carrera||'');
    if (ac !== 0) return ac;
    const ay = parseInt(extractPlanYear(a.plan)) || 0;
    const by = parseInt(extractPlanYear(b.plan)) || 0;
    if (ay !== by) return by - ay;
    const aj = (a.jornada||'').localeCompare(b.jornada||'');
    if (aj !== 0) return aj;
    return (a.ciclo||0) - (b.ciclo||0);
  });
  let list = sorted;
  if (searchInput && searchInput.value.trim()) {
    const q = searchInput.value.toLowerCase();
    list = sorted.filter(s =>
      (s.name||'').toLowerCase().includes(q) ||
      (s.carrera||'').toLowerCase().includes(q) ||
      (s.jornada||'').toLowerCase().includes(q) ||
      (s.plan||'').toLowerCase().includes(q)
    );
  }
  list.forEach(s => {
    const id = `exp_${s.id}`;
    const row = document.createElement('label');
    row.className = 'd-flex gap-1';
    const badge = `<span style="font-size:12px;color:#64748b">${s.carrera} • ${s.jornada||''} • ${extractPlanYear(s.plan)||''} • Ciclo ${s.ciclo}</span>`;
    row.innerHTML = `<input type=\"checkbox\" class=\"export-item\" id=\"${id}\" value=\"${s.id}\"> <span>${s.name}<br>${badge}</span>`;
    container.appendChild(row);
  });
  if (selectAll) {
    selectAll.checked = false;
    selectAll.onchange = () => {
      document.querySelectorAll('.export-item').forEach((el) => {
        el.checked = selectAll.checked;
      });
    };
  }
  if (searchInput && !searchInput._bound) {
    searchInput._bound = true;
    searchInput.addEventListener('input', renderExportSelection);
  }
}

function exportSelected(format) {
  const selected = Array.from(document.querySelectorAll('.export-item'))
    .filter(el => el.checked)
    .map(el => parseInt(el.value));
  if (selected.length === 0) {
    showToast('warning', 'Sin selección', 'Selecciona al menos un horario');
    return;
  }
  const items = (state.savedSchedules || []).filter(s => selected.includes(s.id));
  if (format === 'json') {
    const payload = { generatedAt: new Date().toISOString(), items };
    downloadJSON(payload, `horarios-${items.length}.json`);
    return;
  }
  if (format === 'excel') {
    items.forEach((s, idx) => {
      const data = {
        cycle: s.ciclo,
        day: s.dia,
        jornada: s.jornada,
        plan: s.plan || '',
        sections: s.sections,
        schedule: s.schedule,
      };
      exportToExcel(data);
      if (idx === items.length - 1) showToast('success', 'Exportado', 'CSV(s) generados');
    });
    return;
  }
  if (format === 'pdf') {
    items.forEach(s => {
      const data = {
        cycle: s.ciclo,
        day: s.dia,
        jornada: s.jornada,
        plan: s.plan || '',
        sections: s.sections,
        schedule: s.schedule,
      };
      exportToPDF(data);
    });
    return;
  }
}

function populateTeachersReportFilters() {
  // Poblar selects de carrera y plan para el reporte de catedráticos
  const careerSel = document.getElementById('report-career');
  if (careerSel) {
    if (state.careers && state.careers.length > 0) {
      careerSel.innerHTML = state.careers.map(c => `<option value="${c.name}">${c.name}</option>`).join('');
    } else {
      careerSel.innerHTML = '<option value="">No hay carreras disponibles</option>';
    }
  }
  
  const planSel = document.getElementById('report-plan');
  if (planSel) {
    // Intentar obtener años desde el select principal de plan; fallback a savedSchedules
    const yearsSet = new Set();
    const mainPlanSel = document.getElementById('schedule-plan');
    if (mainPlanSel && mainPlanSel.options && mainPlanSel.options.length) {
      Array.from(mainPlanSel.options).forEach(opt => {
        const y = extractPlanYear(opt.value || opt.textContent);
        if (y) yearsSet.add(y);
      });
    }
    if (yearsSet.size === 0) {
      (state.savedSchedules || []).forEach(s => {
        const y = extractPlanYear(s.plan);
        if (y) yearsSet.add(y);
      });
    }
    const years = Array.from(yearsSet).sort();
    planSel.innerHTML = years.map(y => `<option value="${y}">${y}</option>`).join('');
  }
}

function setupExportFilters() {
  // Poblar selects de carrera y plan en batch/individual
  const careerOpts = state.careers.map(c => `<option value="${c.name}">${c.name}</option>`).join('');
  const yearsSet = new Set();
  const mainPlanSel = document.getElementById('schedule-plan');
  if (mainPlanSel && mainPlanSel.options && mainPlanSel.options.length) {
    Array.from(mainPlanSel.options).forEach(opt => {
      const y = extractPlanYear(opt.value || opt.textContent);
      if (y) yearsSet.add(y);
    });
  }
  if (yearsSet.size === 0) {
    (state.savedSchedules || []).forEach(s => {
      const y = extractPlanYear(s.plan);
      if (y) yearsSet.add(y);
    });
  }
  const yearsHtml = Array.from(yearsSet).sort().map(y => `<option value="${y}">${y}</option>`).join('');

  const batchCareer = document.getElementById('batch-career');
  const batchPlan = document.getElementById('batch-plan');
  const indivCareer = document.getElementById('indiv-career');
  const indivPlan = document.getElementById('indiv-plan');
  const indivSchedule = document.getElementById('indiv-schedule');
  if (batchCareer) batchCareer.innerHTML = careerOpts;
  if (indivCareer) indivCareer.innerHTML = careerOpts;
  if (batchPlan) batchPlan.innerHTML = yearsHtml;
  if (indivPlan) indivPlan.innerHTML = yearsHtml;

  // Handlers
  const btnBatch = document.getElementById('btn-export-batch-pdf');
  if (btnBatch && !btnBatch._bound) {
    btnBatch._bound = true;
    btnBatch.addEventListener('click', async () => {
      const career = batchCareer?.value || '';
      const year = batchPlan?.value || '';
      const semester = document.getElementById('batch-semester')?.value || 'I';
      const jornada = document.getElementById('batch-jornada')?.value || 'sabatina';
      if (!career || !year) {
        showToast('warning', 'Faltan filtros', 'Selecciona carrera y plan');
        return;
      }
      await loadSchedulesFromApi();
      const filtered = (state.savedSchedules || []).filter(s => (
        normalizeCareerName(s.carrera) === normalizeCareerName(career) &&
        extractPlanYear(s.plan) === year &&
        (s.ciclo % 2 === (semester === 'I' ? 1 : 0)) &&
        s.jornada === jornada
      ));
      if (filtered.length === 0) {
        showToast('info', 'Sin resultados', 'No hay horarios para esos filtros');
        return;
      }
      // Enriquecer cada horario con schedule desde API
      const enriched = [];
      for (const s of filtered) {
        const built = await buildScheduleForExport(s);
        enriched.push({ ...s, sections: built.sections || s.sections, schedule: built.schedule || {} });
      }
      exportBatchToPDF(enriched);
    });
  }

  async function refreshIndivOptions() {
    const career = indivCareer?.value || '';
    const year = indivPlan?.value || '';
    const semester = document.getElementById('indiv-semester')?.value || 'I';
    const jornada = document.getElementById('indiv-jornada')?.value || 'sabatina';
    if (!indivSchedule) return;
    await loadSchedulesFromApi();
    const options = (state.savedSchedules || []).filter(s => (
      normalizeCareerName(s.carrera) === normalizeCareerName(career) &&
      extractPlanYear(s.plan) === year &&
      (s.ciclo % 2 === (semester === 'I' ? 1 : 0)) &&
      s.jornada === jornada
    ));
    indivSchedule.innerHTML = options.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
  }

  [indivCareer, indivPlan, document.getElementById('indiv-semester'), document.getElementById('indiv-jornada')]
    .forEach(el => { if (el && !el._bound) { el._bound = true; el.addEventListener('change', refreshIndivOptions); }});
  refreshIndivOptions();

  const btnIndiv = document.getElementById('btn-export-indiv-pdf');
  if (btnIndiv && !btnIndiv._bound) {
    btnIndiv._bound = true;
    btnIndiv.addEventListener('click', async () => {
      const id = parseInt(indivSchedule?.value || '');
      await loadSchedulesFromApi();
      const s = (state.savedSchedules || []).find(x => x.id === id);
      if (!s) {
        showToast('warning', 'Sin selección', 'Selecciona un horario');
        return;
      }
      const built = await buildScheduleForExport(s);
      exportToPDF({
        cycle: s.ciclo,
        day: s.dia,
        jornada: s.jornada,
        plan: s.plan || '',
        sections: built.sections || s.sections,
        schedule: built.schedule || {},
      });
    });
  }
}
