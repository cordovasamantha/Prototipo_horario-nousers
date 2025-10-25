const express = require('express');
const router = express.Router();
const { query } = require('../config/database');

// GET /api/carreras
router.get('/', async (req, res) => {
  try {
    const rows = await query(`
      SELECT id, nombre, codigo, descripcion, duracion_anos, creditos_requeridos, activo, fecha_creacion, fecha_actualizacion
      FROM carreras WHERE activo = true ORDER BY nombre ASC`);
    res.json({ success: true, data: rows, count: rows.length });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// GET /api/carreras/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const rows = await query(`
      SELECT id, nombre, codigo, descripcion, duracion_anos, creditos_requeridos, activo, fecha_creacion, fecha_actualizacion
      FROM carreras WHERE id = ? AND activo = true`, [id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Carrera no encontrada' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// POST /api/carreras
router.post('/', async (req, res) => {
  try {
    const { nombre, codigo, descripcion, duracion_anos, creditos_requeridos } = req.body;
    if (!nombre || !codigo) return res.status(400).json({ success: false, message: 'Nombre y código son obligatorios' });
    const dup = await query('SELECT id FROM carreras WHERE codigo = ?', [codigo]);
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Ya existe una carrera con este código' });
    const result = await query(
      'INSERT INTO carreras (nombre, codigo, descripcion, duracion_anos, creditos_requeridos) VALUES (?, ?, ?, ?, ?)',
      [nombre, codigo, descripcion || null, duracion_anos || 0, creditos_requeridos || 0]
    );
    const row = await query('SELECT id, nombre, codigo, descripcion, duracion_anos, creditos_requeridos, activo, fecha_creacion, fecha_actualizacion FROM carreras WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Carrera creada', data: row[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// PUT /api/carreras/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, codigo, descripcion, duracion_anos, creditos_requeridos } = req.body;
    if (!nombre || !codigo) return res.status(400).json({ success: false, message: 'Nombre y código son obligatorios' });
    const exist = await query('SELECT id FROM carreras WHERE id = ? AND activo = true', [id]);
    if (exist.length === 0) return res.status(404).json({ success: false, message: 'Carrera no encontrada' });
    const dup = await query('SELECT id FROM carreras WHERE codigo = ? AND id != ?', [codigo, id]);
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Ya existe otra carrera con este código' });
    await query(
      'UPDATE carreras SET nombre = ?, codigo = ?, descripcion = ?, duracion_anos = ?, creditos_requeridos = ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?',
      [nombre, codigo, descripcion || null, duracion_anos || 0, creditos_requeridos || 0, id]
    );
    const row = await query('SELECT id, nombre, codigo, descripcion, duracion_anos, creditos_requeridos, activo, fecha_creacion, fecha_actualizacion FROM carreras WHERE id = ?', [id]);
    res.json({ success: true, message: 'Carrera actualizada', data: row[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// DELETE /api/carreras/:id (soft delete, bloquea si tiene ciclos)
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const exist = await query('SELECT id FROM carreras WHERE id = ? AND activo = true', [id]);
    if (exist.length === 0) return res.status(404).json({ success: false, message: 'Carrera no encontrada' });
    const ciclos = await query('SELECT id FROM ciclos WHERE carrera_id = ? AND activo = true', [id]);
    if (ciclos.length > 0) return res.status(409).json({ success: false, message: 'No se puede eliminar: tiene ciclos asociados', ciclos_count: ciclos.length });
    await query('UPDATE carreras SET activo = false, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    res.json({ success: true, message: 'Carrera eliminada' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

module.exports = router;


