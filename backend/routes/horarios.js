const express = require('express');
const router = express.Router();
const { query, getConnection } = require('../config/database');

// =============================================
// FUNCIONES DE VALIDACIÓN DE HORARIOS
// =============================================

/**
 * Valida que no haya conflictos de catedráticos en el mismo horario
 * @param {Array} items - Array de items del horario
 * @param {number} horarioId - ID del horario (opcional para edición)
 * @returns {Object} - { isValid: boolean, errors: Array }
 */
async function validateTeacherConflicts(items, horarioId = null) {
  const errors = [];
  const teacherTimeSlots = new Map(); // Map<teacherId, Set<timeSlot>>
  
  // Filtrar solo items válidos con catedrático y horario
  const validItems = items.filter(item => 
    item.teacher_id && 
    item.day_of_week && 
    item.hour_slot && 
    !item.section?.startsWith('_section_classroom_')
  );
  
  for (const item of validItems) {
    const timeSlot = `${item.day_of_week}_${item.hour_slot}`;
    
    if (!teacherTimeSlots.has(item.teacher_id)) {
      teacherTimeSlots.set(item.teacher_id, new Set());
    }
    
    const teacherSlots = teacherTimeSlots.get(item.teacher_id);
    
    if (teacherSlots.has(timeSlot)) {
      // Obtener nombre del catedrático para el error
      const teacherInfo = await query(
        'SELECT nombre, apellido FROM catedraticos WHERE id = ?', 
        [item.teacher_id]
      );
      const teacherName = teacherInfo.length > 0 
        ? `${teacherInfo[0].nombre} ${teacherInfo[0].apellido}`.trim()
        : `ID: ${item.teacher_id}`;
      
      errors.push({
        type: 'teacher_conflict',
        message: `El catedrático ${teacherName} está asignado en múltiples secciones el ${item.day_of_week} de ${item.hour_slot}`,
        teacher_id: item.teacher_id,
        day: item.day_of_week,
        hour: item.hour_slot,
        section: item.section
      });
    } else {
      teacherSlots.add(timeSlot);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Valida que no haya cursos duplicados en la misma sección
 * @param {Array} items - Array de items del horario
 * @returns {Object} - { isValid: boolean, errors: Array }
 */
async function validateCourseDuplicates(items) {
  const errors = [];
  const sectionCourses = new Map(); // Map<section, Set<courseId>>
  
  // Filtrar solo items válidos con curso
  const validItems = items.filter(item => 
    item.course_id && 
    item.section && 
    !item.section.startsWith('_section_classroom_')
  );
  
  for (const item of validItems) {
    if (!sectionCourses.has(item.section)) {
      sectionCourses.set(item.section, new Set());
    }
    
    const sectionCourseSet = sectionCourses.get(item.section);
    
    if (sectionCourseSet.has(item.course_id)) {
      // Obtener nombre del curso para el error
      const courseInfo = await query(
        'SELECT codigo, nombre FROM cursos WHERE id = ?', 
        [item.course_id]
      );
      const courseName = courseInfo.length > 0 
        ? `${courseInfo[0].codigo} - ${courseInfo[0].nombre}`
        : `ID: ${item.course_id}`;
      
      errors.push({
        type: 'course_duplicate',
        message: `El curso ${courseName} está duplicado en la sección ${item.section}`,
        course_id: item.course_id,
        section: item.section
      });
    } else {
      sectionCourseSet.add(item.course_id);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Valida que no haya conflictos de salones en el mismo horario
 * @param {Array} items - Array de items del horario
 * @returns {Object} - { isValid: boolean, errors: Array }
 */
async function validateClassroomConflicts(items) {
  const errors = [];
  const classroomTimeSlots = new Map(); // Map<classroomId, Set<timeSlot>>
  
  // Filtrar solo items válidos con salón y horario
  const validItems = items.filter(item => 
    item.classroom_id && 
    item.day_of_week && 
    item.hour_slot && 
    !item.section?.startsWith('_section_classroom_')
  );
  
  for (const item of validItems) {
    const timeSlot = `${item.day_of_week}_${item.hour_slot}`;
    
    if (!classroomTimeSlots.has(item.classroom_id)) {
      classroomTimeSlots.set(item.classroom_id, new Set());
    }
    
    const classroomSlots = classroomTimeSlots.get(item.classroom_id);
    
    if (classroomSlots.has(timeSlot)) {
      // Obtener código del salón para el error
      const classroomInfo = await query(
        'SELECT codigo FROM salones WHERE id = ?', 
        [item.classroom_id]
      );
      const classroomCode = classroomInfo.length > 0 
        ? classroomInfo[0].codigo
        : `ID: ${item.classroom_id}`;
      
      errors.push({
        type: 'classroom_conflict',
        message: `El salón ${classroomCode} está ocupado en múltiples secciones el ${item.day_of_week} de ${item.hour_slot}`,
        classroom_id: item.classroom_id,
        day: item.day_of_week,
        hour: item.hour_slot,
        section: item.section
      });
    } else {
      classroomSlots.add(timeSlot);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Ejecuta todas las validaciones de horario
 * @param {Array} items - Array de items del horario
 * @param {number} horarioId - ID del horario (opcional para edición)
 * @returns {Object} - { isValid: boolean, errors: Array }
 */
async function validateScheduleItems(items, horarioId = null) {
  const allErrors = [];
  
  // Validar conflictos de catedráticos
  const teacherValidation = await validateTeacherConflicts(items, horarioId);
  if (!teacherValidation.isValid) {
    allErrors.push(...teacherValidation.errors);
  }
  
  // Validar cursos duplicados en secciones
  const courseValidation = await validateCourseDuplicates(items);
  if (!courseValidation.isValid) {
    allErrors.push(...courseValidation.errors);
  }
  
  // Validar conflictos de salones
  const classroomValidation = await validateClassroomConflicts(items);
  if (!classroomValidation.isValid) {
    allErrors.push(...classroomValidation.errors);
  }
  
  return {
    isValid: allErrors.length === 0,
    errors: allErrors
  };
}

// Helper: construir cláusulas de filtro
function buildFilters(q) {
  const where = [];
  const params = [];
  if (q.carrera_id) { where.push('carrera_id = ?'); params.push(q.carrera_id); }
  if (q.ciclo_id) { where.push('ciclo_id = ?'); params.push(q.ciclo_id); }
  if (q.semestre) { where.push('semestre = ?'); params.push(q.semestre); }
  if (q.jornada) { where.push('jornada = ?'); params.push(q.jornada); }
  if (q.plan_ano) { where.push('plan_ano = ?'); params.push(q.plan_ano); }
  if (q.activo != null) { where.push('activo = ?'); params.push(q.activo); }
  return { where: where.length ? 'WHERE ' + where.join(' AND ') : '', params };
}

// GET /api/horarios (con filtros opcionales)
router.get('/', async (req, res) => {
  try {
    const { where, params } = buildFilters(req.query || {});
    const rows = await query(
      `SELECT id, carrera_id, ciclo_id, semestre, jornada, plan_ano, nombre, activo, fecha_creacion, fecha_actualizacion
       FROM horarios ${where} ORDER BY fecha_creacion DESC`, params
    );
    res.json({ success: true, data: rows, count: rows.length });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// GET /api/horarios/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const rows = await query(
      `SELECT id, carrera_id, ciclo_id, semestre, jornada, plan_ano, nombre, datos_horario, activo, fecha_creacion, fecha_actualizacion
       FROM horarios WHERE id = ?`, [id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Horario no encontrado' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// POST /api/horarios
router.post('/', async (req, res) => {
  try {
    const { career_id, cycle_id, semester, jornada, plan_ano, nombre, datos_horario } = req.body || {};
    if (!career_id || !cycle_id || !semester || !jornada || !plan_ano || !nombre) {
      return res.status(400).json({ success: false, message: 'Campos obligatorios: career_id, cycle_id, semester, jornada, plan_ano, nombre' });
    }
    const dup = await query(
      'SELECT id FROM horarios WHERE carrera_id = ? AND ciclo_id = ? AND semestre = ? AND jornada = ? AND plan_ano = ? AND activo = true',
      [career_id, cycle_id, semester, jornada, plan_ano]
    );
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Ya existe un horario con estos parámetros' });
    const result = await query(
      'INSERT INTO horarios (carrera_id, ciclo_id, semestre, jornada, plan_ano, nombre, datos_horario, activo) VALUES (?, ?, ?, ?, ?, ?, ?, true)',
      [career_id, cycle_id, semester, jornada, plan_ano, nombre, JSON.stringify(datos_horario || {})]
    );
    const row = await query('SELECT id, carrera_id, ciclo_id, semestre, jornada, plan_ano, nombre, activo, fecha_creacion, fecha_actualizacion FROM horarios WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Horario creado', data: row[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// PUT /api/horarios/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { career_id, cycle_id, semester, jornada, plan_ano, nombre, datos_horario } = req.body || {};
    const exist = await query('SELECT id FROM horarios WHERE id = ?', [id]);
    if (exist.length === 0) return res.status(404).json({ success: false, message: 'Horario no encontrado' });
    await query(
      'UPDATE horarios SET carrera_id = ?, ciclo_id = ?, semestre = ?, jornada = ?, plan_ano = ?, nombre = ?, datos_horario = ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?',
      [career_id, cycle_id, semester, jornada, plan_ano, nombre, JSON.stringify(datos_horario || {}), id]
    );
    const row = await query('SELECT id, carrera_id, ciclo_id, semestre, jornada, plan_ano, nombre, activo, fecha_creacion, fecha_actualizacion FROM horarios WHERE id = ?', [id]);
    res.json({ success: true, message: 'Horario actualizado', data: row[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// DELETE /api/horarios/:id (hard delete)
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    console.log('🗑️ Eliminando horario con ID:', id);
    
    // Verificar que el horario existe
    const exist = await query('SELECT id FROM horarios WHERE id = ?', [id]);
    if (exist.length === 0) {
      console.log('❌ Horario no encontrado con ID:', id);
      return res.status(404).json({ success: false, message: 'Horario no encontrado' });
    }
    
    console.log('✅ Horario encontrado, procediendo con eliminación física...');
    
    // Eliminar elementos del horario primero (cascade delete)
    await query('DELETE FROM elementos_horario WHERE horario_id = ?', [id]);
    console.log('🗑️ Elementos del horario eliminados');
    
    // Eliminar el horario físicamente
    await query('DELETE FROM horarios WHERE id = ?', [id]);
    console.log('✅ Horario eliminado físicamente de la BD');
    
    res.json({ success: true, message: 'Horario eliminado permanentemente' });
  } catch (err) {
    console.error('❌ Error eliminando horario:', err);
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// ITEMS: GET /api/horarios/:id/items
router.get('/:id/items', async (req, res) => {
  try {
    const { id } = req.params;
    const rows = await query(
      `SELECT id, horario_id, seccion, dia_semana, hora_slot, curso_id, catedratico_id, salon_id, fecha_creacion, fecha_actualizacion
       FROM elementos_horario WHERE horario_id = ? ORDER BY seccion ASC, dia_semana ASC, hora_slot ASC`,
      [id]
    );
    const items = rows.map(r => ({
      id: r.id,
      schedule_id: r.horario_id,
      section: r.seccion,
      day_of_week: r.dia_semana,
      hour_slot: r.hora_slot,
      course_id: r.curso_id,
      teacher_id: r.catedratico_id,
      classroom_id: r.salon_id,
      created_at: r.fecha_creacion,
      updated_at: r.fecha_actualizacion
    }));
    res.json({ success: true, data: items, count: items.length });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// ITEMS COMPLETE: GET /api/horarios/:id/items-complete (con JOINs)
router.get('/:id/items-complete', async (req, res) => {
  try {
    const { id } = req.params;
    const rows = await query(
      `SELECT 
        eh.id,
        eh.horario_id,
        eh.seccion,
        eh.dia_semana,
        eh.hora_slot,
        eh.curso_id,
        eh.catedratico_id,
        eh.salon_id,
        eh.fecha_creacion,
        eh.fecha_actualizacion,
        c.nombre as curso_nombre,
        cat.nombre as catedratico_nombre,
        cat.apellido as catedratico_apellido,
        s.codigo as salon_codigo
       FROM elementos_horario eh
       LEFT JOIN cursos c ON eh.curso_id = c.id
       LEFT JOIN catedraticos cat ON eh.catedratico_id = cat.id
       LEFT JOIN salones s ON eh.salon_id = s.id
       WHERE eh.horario_id = ? 
       ORDER BY eh.seccion ASC, eh.dia_semana ASC, eh.hora_slot ASC`,
      [id]
    );
    const items = rows.map(r => ({
      id: r.id,
      schedule_id: r.horario_id,
      section: r.seccion,
      day_of_week: r.dia_semana,
      hour_slot: r.hora_slot,
      course_id: r.curso_id,
      teacher_id: r.catedratico_id,
      classroom_id: r.salon_id,
      curso_nombre: r.curso_nombre,
      catedratico_nombre: r.catedratico_nombre,
      catedratico_apellido: r.catedratico_apellido,
      salon_codigo: r.salon_codigo,
      created_at: r.fecha_creacion,
      updated_at: r.fecha_actualizacion
    }));
    res.json({ success: true, data: items, count: items.length });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// ITEMS: POST /api/horarios/:id/items (bulk replace)
router.post('/:id/items', async (req, res) => {
  const conn = await getConnection();
  try {
    const { id } = req.params;
    const { items } = req.body || {};
    console.log('📥 Recibiendo items para horario:', id);
    console.log('📋 Items recibidos:', JSON.stringify(items, null, 2));
    
    if (!Array.isArray(items)) return res.status(400).json({ success: false, message: 'items debe ser un arreglo' });
    
    // =============================================
    // VALIDACIONES DE HORARIO
    // =============================================
    console.log('🔍 Ejecutando validaciones de horario...');
    const validation = await validateScheduleItems(items, id);
    
    if (!validation.isValid) {
      console.log('❌ Validaciones fallidas:', validation.errors);
      return res.status(400).json({
        success: false,
        message: 'El horario tiene conflictos que deben resolverse',
        validation_errors: validation.errors,
        error_count: validation.errors.length
      });
    }
    
    console.log('✅ Todas las validaciones pasaron correctamente');
    
    await conn.beginTransaction();
    console.log('🗑️ Eliminando elementos existentes...');
    await conn.query('DELETE FROM elementos_horario WHERE horario_id = ?', [id]);
    // Normalizar días al español según ENUM de la BD
    const mapDia = (v) => {
      if (!v) return null;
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
      return dict[x] || x;
    };
    console.log('🔄 Procesando items...');
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      console.log(`📝 Procesando item ${i + 1}/${items.length}:`, it);
      
      // Manejar salones de sección de manera especial
      if (it.section && it.section.startsWith('_section_classroom_')) {
        console.log('🏫 Procesando salón de sección:', it.section);
        // Para salones de sección, solo guardar el salon_id sin dia_semana ni hora_slot
        if (it.classroom_id) {
          console.log('💾 Insertando salón de sección con ID:', it.classroom_id);
          await conn.query(
            'INSERT INTO elementos_horario (horario_id, seccion, dia_semana, hora_slot, curso_id, catedratico_id, salon_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [id, it.section, null, null, null, null, it.classroom_id]
          );
          console.log('✅ Salón de sección insertado correctamente');
        } else {
          console.log('⚠️ Salón de sección sin classroom_id, saltando');
        }
      } else {
        console.log('📅 Procesando item normal de horario');
        // Para items normales de horario
        const dia = mapDia(it.day_of_week);
        console.log('💾 Insertando item normal:', {
          horario_id: id,
          seccion: it.section,
          dia_semana: dia,
          hora_slot: it.hour_slot,
          curso_id: it.course_id || null,
          catedratico_id: it.teacher_id || null,
          salon_id: it.classroom_id || null
        });
        await conn.query(
          'INSERT INTO elementos_horario (horario_id, seccion, dia_semana, hora_slot, curso_id, catedratico_id, salon_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [id, it.section, dia, it.hour_slot, it.course_id || null, it.teacher_id || null, it.classroom_id || null]
        );
        console.log('✅ Item normal insertado correctamente');
      }
    }
    await conn.commit();
    res.json({ success: true, message: 'Items actualizados' });
  } catch (err) {
    console.error('❌ Error en endpoint /items:', err);
    console.error('❌ Stack trace:', err.stack);
    try { await conn.rollback(); } catch (e) { console.error('❌ Error en rollback:', e); }
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message, stack: err.stack });
  } finally {
    try { conn.release(); } catch (e) { console.error('❌ Error liberando conexión:', e); }
  }
});

// VALIDATE: POST /api/horarios/validate
router.post('/validate', async (req, res) => {
  try {
    console.log('📥 Datos recibidos en /validate:', req.body);
    const { items, horario_id } = req.body || {};
    
    console.log('📋 Items recibidos:', items);
    console.log('📋 Tipo de items:', typeof items, Array.isArray(items));
    
    if (!Array.isArray(items)) {
      console.log('❌ Error: items no es un arreglo');
      return res.status(400).json({ 
        success: false, 
        message: 'items debe ser un arreglo',
        received_type: typeof items,
        received_value: items
      });
    }
    
    console.log('🔍 Validando horario sin guardar...');
    const validation = await validateScheduleItems(items, horario_id);
    
    if (validation.isValid) {
      res.json({
        success: true,
        message: 'El horario es válido',
        validation_errors: [],
        error_count: 0
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'El horario tiene conflictos que deben resolverse',
        validation_errors: validation.errors,
        error_count: validation.errors.length
      });
    }
  } catch (err) {
    console.error('❌ Error en validación:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Error interno del servidor', 
      error: err.message 
    });
  }
});

module.exports = router;


