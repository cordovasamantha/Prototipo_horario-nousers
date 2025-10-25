const express = require('express');
const router = express.Router();
const { query } = require('../config/database');

// GET /api/salones?edificio_id=ID
router.get('/', async (req, res) => {
  try {
    const { edificio_id } = req.query;
    let rows;
    if (edificio_id) {
      rows = await query(
        `SELECT id, codigo, edificio_id, piso, numero_salon, capacidad, tipo_salon, equipamiento, activo, fecha_creacion, fecha_actualizacion
         FROM salones WHERE activo = true AND edificio_id = ? ORDER BY piso ASC, numero_salon ASC, codigo ASC`,
        [edificio_id]
      );
    } else {
      rows = await query(
        `SELECT id, codigo, edificio_id, piso, numero_salon, capacidad, tipo_salon, equipamiento, activo, fecha_creacion, fecha_actualizacion
         FROM salones WHERE activo = true ORDER BY edificio_id ASC, piso ASC, numero_salon ASC`
      );
    }
    res.json({ success: true, data: rows, count: rows.length });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// GET /api/salones/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const rows = await query(
      `SELECT id, codigo, edificio_id, piso, numero_salon, capacidad, tipo_salon, equipamiento, activo, fecha_creacion, fecha_actualizacion
       FROM salones WHERE id = ? AND activo = true`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Salón no encontrado' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// POST /api/salones
router.post('/', async (req, res) => {
  try {
    const { codigo, edificio_id, piso, numero_salon, capacidad, tipo_salon, equipamiento } = req.body;
    if (!codigo || !edificio_id) return res.status(400).json({ success: false, message: 'codigo y edificio_id son obligatorios' });
    const dup = await query('SELECT id FROM salones WHERE edificio_id = ? AND codigo = ?', [edificio_id, codigo]);
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Ya existe un salón con este código en el edificio' });
    const result = await query(
      'INSERT INTO salones (codigo, edificio_id, piso, numero_salon, capacidad, tipo_salon, equipamiento) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [codigo, edificio_id, piso || 1, numero_salon || null, capacidad || 0, tipo_salon || 'aula', equipamiento || null]
    );
    const row = await query('SELECT id, codigo, edificio_id, piso, numero_salon, capacidad, tipo_salon, equipamiento, activo, fecha_creacion, fecha_actualizacion FROM salones WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Salón creado', data: row[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// PUT /api/salones/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { codigo, edificio_id, piso, numero_salon, capacidad, tipo_salon, equipamiento } = req.body;
    if (!codigo || !edificio_id) return res.status(400).json({ success: false, message: 'codigo y edificio_id son obligatorios' });
    const exist = await query('SELECT id FROM salones WHERE id = ? AND activo = true', [id]);
    if (exist.length === 0) return res.status(404).json({ success: false, message: 'Salón no encontrado' });
    const dup = await query('SELECT id FROM salones WHERE edificio_id = ? AND codigo = ? AND id != ?', [edificio_id, codigo, id]);
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Ya existe otro salón con este código en el edificio' });
    await query(
      'UPDATE salones SET codigo = ?, edificio_id = ?, piso = ?, numero_salon = ?, capacidad = ?, tipo_salon = ?, equipamiento = ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?',
      [codigo, edificio_id, piso || 1, numero_salon || null, capacidad || 0, tipo_salon || 'aula', equipamiento || null, id]
    );
    const row = await query('SELECT id, codigo, edificio_id, piso, numero_salon, capacidad, tipo_salon, equipamiento, activo, fecha_creacion, fecha_actualizacion FROM salones WHERE id = ?', [id]);
    res.json({ success: true, message: 'Salón actualizado', data: row[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// DELETE /api/salones/:id (soft)
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const exist = await query('SELECT id FROM salones WHERE id = ? AND activo = true', [id]);
    if (exist.length === 0) return res.status(404).json({ success: false, message: 'Salón no encontrado' });
    await query('UPDATE salones SET activo = false, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    res.json({ success: true, message: 'Salón eliminado' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

module.exports = router;


