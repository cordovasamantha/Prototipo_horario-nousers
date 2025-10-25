const express = require('express');
const router = express.Router();
const { query } = require('../config/database');

// GET /api/ciclos?career_id=ID
router.get('/', async (req, res) => {
  try {
    const { career_id } = req.query;
    let rows;
    if (career_id) {
      rows = await query(
        `SELECT id, carrera_id, numero_ciclo, nombre, descripcion, activo, fecha_creacion, fecha_actualizacion
         FROM ciclos WHERE activo = true AND carrera_id = ? ORDER BY numero_ciclo ASC`,
        [career_id]
      );
    } else {
      rows = await query(
        `SELECT id, carrera_id, numero_ciclo, nombre, descripcion, activo, fecha_creacion, fecha_actualizacion
         FROM ciclos WHERE activo = true ORDER BY carrera_id ASC, numero_ciclo ASC`
      );
    }
    res.json({ success: true, data: rows, count: rows.length });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// GET /api/ciclos/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const rows = await query(
      `SELECT id, carrera_id, numero_ciclo, nombre, descripcion, activo, fecha_creacion, fecha_actualizacion
       FROM ciclos WHERE id = ? AND activo = true`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Ciclo no encontrado' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// POST /api/ciclos
router.post('/', async (req, res) => {
  try {
    const { carrera_id, numero_ciclo, nombre, descripcion } = req.body;
    if (!carrera_id || !numero_ciclo || !nombre) {
      return res.status(400).json({ success: false, message: 'carrera_id, numero_ciclo y nombre son obligatorios' });
    }
    // Evitar duplicados por carrera + numero_ciclo
    const dup = await query('SELECT id FROM ciclos WHERE carrera_id = ? AND numero_ciclo = ?', [carrera_id, numero_ciclo]);
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Ya existe el ciclo en esta carrera' });
    const result = await query(
      'INSERT INTO ciclos (carrera_id, numero_ciclo, nombre, descripcion) VALUES (?, ?, ?, ?)',
      [carrera_id, numero_ciclo, nombre, descripcion || null]
    );
    const row = await query('SELECT id, carrera_id, numero_ciclo, nombre, descripcion, activo, fecha_creacion, fecha_actualizacion FROM ciclos WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Ciclo creado', data: row[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// PUT /api/ciclos/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { carrera_id, numero_ciclo, nombre, descripcion } = req.body;
    if (!carrera_id || !numero_ciclo || !nombre) {
      return res.status(400).json({ success: false, message: 'carrera_id, numero_ciclo y nombre son obligatorios' });
    }
    const exist = await query('SELECT id FROM ciclos WHERE id = ? AND activo = true', [id]);
    if (exist.length === 0) return res.status(404).json({ success: false, message: 'Ciclo no encontrado' });

    const dup = await query('SELECT id FROM ciclos WHERE carrera_id = ? AND numero_ciclo = ? AND id != ?', [carrera_id, numero_ciclo, id]);
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Ya existe el ciclo con ese número' });

    await query(
      'UPDATE ciclos SET carrera_id = ?, numero_ciclo = ?, nombre = ?, descripcion = ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?',
      [carrera_id, numero_ciclo, nombre, descripcion || null, id]
    );
    const row = await query('SELECT id, carrera_id, numero_ciclo, nombre, descripcion, activo, fecha_creacion, fecha_actualizacion FROM ciclos WHERE id = ?', [id]);
    res.json({ success: true, message: 'Ciclo actualizado', data: row[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// DELETE /api/ciclos/:id (soft delete, bloquea si tiene cursos)
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const exist = await query('SELECT id FROM ciclos WHERE id = ? AND activo = true', [id]);
    if (exist.length === 0) return res.status(404).json({ success: false, message: 'Ciclo no encontrado' });
  const cursos = await query('SELECT id FROM cursos WHERE ciclo_id = ?', [id]);
    if (cursos.length > 0) return res.status(409).json({ success: false, message: 'No se puede eliminar: tiene cursos asociados', cursos_count: cursos.length });
    await query('UPDATE ciclos SET activo = false, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    res.json({ success: true, message: 'Ciclo eliminado' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

module.exports = router;


