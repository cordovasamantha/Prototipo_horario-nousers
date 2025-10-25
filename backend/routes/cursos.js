const express = require('express');
const router = express.Router();
const { query } = require('../config/database');

// GET /api/cursos?ciclo_id=ID
router.get('/', async (req, res) => {
  try {
    const { ciclo_id } = req.query;
    let rows;
    if (ciclo_id) {
      rows = await query(
        `SELECT id, ciclo_id, codigo, nombre, creditos, prerrequisitos, descripcion, activo, fecha_creacion, fecha_actualizacion
         FROM cursos WHERE activo = true AND ciclo_id = ? ORDER BY codigo ASC`,
        [ciclo_id]
      );
    } else {
      rows = await query(
        `SELECT id, ciclo_id, codigo, nombre, creditos, prerrequisitos, descripcion, activo, fecha_creacion, fecha_actualizacion
         FROM cursos WHERE activo = true ORDER BY ciclo_id ASC, codigo ASC`
      );
    }
    res.json({ success: true, data: rows, count: rows.length });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// GET /api/cursos/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const rows = await query(
      `SELECT id, ciclo_id, codigo, nombre, creditos, prerrequisitos, descripcion, activo, fecha_creacion, fecha_actualizacion
       FROM cursos WHERE id = ? AND activo = true`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Curso no encontrado' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// POST /api/cursos
router.post('/', async (req, res) => {
  try {
    const { ciclo_id, codigo, nombre, creditos, prerrequisitos, descripcion } = req.body;
    if (!ciclo_id || !codigo || !nombre || creditos == null) {
      return res.status(400).json({ success: false, message: 'ciclo_id, codigo, nombre y creditos son obligatorios' });
    }
    const dup = await query('SELECT id FROM cursos WHERE ciclo_id = ? AND codigo = ?', [ciclo_id, codigo]);
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Ya existe un curso con ese código en el ciclo' });
    const result = await query(
      'INSERT INTO cursos (ciclo_id, codigo, nombre, creditos, prerrequisitos, descripcion) VALUES (?, ?, ?, ?, ?, ?)',
      [ciclo_id, codigo, nombre, creditos, prerrequisitos || '', descripcion || null]
    );
    const row = await query('SELECT id, ciclo_id, codigo, nombre, creditos, prerrequisitos, descripcion, activo, fecha_creacion, fecha_actualizacion FROM cursos WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Curso creado', data: row[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// PUT /api/cursos/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { ciclo_id, codigo, nombre, creditos, prerrequisitos, descripcion } = req.body;
    if (!ciclo_id || !codigo || !nombre || creditos == null) {
      return res.status(400).json({ success: false, message: 'ciclo_id, codigo, nombre y creditos son obligatorios' });
    }
    const exist = await query('SELECT id FROM cursos WHERE id = ? AND activo = true', [id]);
    if (exist.length === 0) return res.status(404).json({ success: false, message: 'Curso no encontrado' });
    const dup = await query('SELECT id FROM cursos WHERE ciclo_id = ? AND codigo = ? AND id != ?', [ciclo_id, codigo, id]);
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Ya existe otro curso con ese código en el ciclo' });
    await query(
      'UPDATE cursos SET ciclo_id = ?, codigo = ?, nombre = ?, creditos = ?, prerrequisitos = ?, descripcion = ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?',
      [ciclo_id, codigo, nombre, creditos, prerrequisitos || '', descripcion || null, id]
    );
    const row = await query('SELECT id, ciclo_id, codigo, nombre, creditos, prerrequisitos, descripcion, activo, fecha_creacion, fecha_actualizacion FROM cursos WHERE id = ?', [id]);
    res.json({ success: true, message: 'Curso actualizado', data: row[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// DELETE /api/cursos/:id (soft)
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const exist = await query('SELECT id FROM cursos WHERE id = ? AND activo = true', [id]);
    if (exist.length === 0) return res.status(404).json({ success: false, message: 'Curso no encontrado' });
    await query('UPDATE cursos SET activo = false, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    res.json({ success: true, message: 'Curso eliminado' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

module.exports = router;


