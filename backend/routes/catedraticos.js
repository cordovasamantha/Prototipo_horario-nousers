const express = require('express');
const router = express.Router();
const { query } = require('../config/database');

// GET /api/catedraticos?career_id=ID
router.get('/', async (req, res) => {
  try {
    const { career_id } = req.query;
    let rows;
    if (career_id) {
      rows = await query(
        `SELECT id, nombre, apellido, titulo, especialidad, email, telefono, carrera_id, activo, fecha_creacion, fecha_actualizacion
         FROM catedraticos WHERE activo = true AND carrera_id = ? ORDER BY nombre ASC`,
        [career_id]
      );
    } else {
      rows = await query(
        `SELECT id, nombre, apellido, titulo, especialidad, email, telefono, carrera_id, activo, fecha_creacion, fecha_actualizacion
         FROM catedraticos WHERE activo = true ORDER BY carrera_id ASC, nombre ASC`
      );
    }
    res.json({ success: true, data: rows, count: rows.length });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// GET /api/catedraticos/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const rows = await query(
      `SELECT id, nombre, apellido, titulo, especialidad, email, telefono, carrera_id, activo, fecha_creacion, fecha_actualizacion
       FROM catedraticos WHERE id = ? AND activo = true`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Catedrático no encontrado' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// POST /api/catedraticos
router.post('/', async (req, res) => {
  try {
    const { nombre, apellido, titulo, especialidad, email, telefono, carrera_id } = req.body;
    if (!nombre || !carrera_id) return res.status(400).json({ success: false, message: 'nombre y carrera_id son obligatorios' });
  const emailValue = (email && String(email).trim()) ? String(email).trim() : null;
  // Permitir mismo email en distintas carreras: validar por (email, carrera_id)
  if (emailValue) {
    const dup = await query('SELECT id FROM catedraticos WHERE email = ? AND carrera_id = ?', [emailValue, carrera_id]);
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Ya existe un catedrático con este email en esta carrera' });
  }
    const result = await query(
      'INSERT INTO catedraticos (nombre, apellido, titulo, especialidad, email, telefono, carrera_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [nombre, (apellido && apellido.trim()) || null, (titulo && titulo.trim()) || null, (especialidad && especialidad.trim()) || null, emailValue, (telefono && telefono.trim()) || null, carrera_id]
    );
    const row = await query('SELECT id, nombre, apellido, titulo, especialidad, email, telefono, carrera_id, activo, fecha_creacion, fecha_actualizacion FROM catedraticos WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Catedrático creado', data: row[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// PUT /api/catedraticos/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, apellido, titulo, especialidad, email, telefono, carrera_id } = req.body;
    if (!nombre || !carrera_id) return res.status(400).json({ success: false, message: 'nombre y carrera_id son obligatorios' });
    const exist = await query('SELECT id FROM catedraticos WHERE id = ? AND activo = true', [id]);
    if (exist.length === 0) return res.status(404).json({ success: false, message: 'Catedrático no encontrado' });
  if (email) {
    // Permitir mismo email en distintas carreras
    const dup = await query('SELECT id FROM catedraticos WHERE email = ? AND carrera_id = ? AND id != ?', [email, carrera_id, id]);
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Ya existe otro catedrático con este email en esta carrera' });
  }
    await query(
      'UPDATE catedraticos SET nombre = ?, apellido = ?, titulo = ?, especialidad = ?, email = ?, telefono = ?, carrera_id = ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?',
      [nombre, apellido || null, titulo || null, especialidad || null, email || null, telefono || null, carrera_id, id]
    );
    const row = await query('SELECT id, nombre, apellido, titulo, especialidad, email, telefono, carrera_id, activo, fecha_creacion, fecha_actualizacion FROM catedraticos WHERE id = ?', [id]);
    res.json({ success: true, message: 'Catedrático actualizado', data: row[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

// DELETE /api/catedraticos/:id (soft)
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const exist = await query('SELECT id FROM catedraticos WHERE id = ? AND activo = true', [id]);
    if (exist.length === 0) return res.status(404).json({ success: false, message: 'Catedrático no encontrado' });
    await query('UPDATE catedraticos SET activo = false, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    res.json({ success: true, message: 'Catedrático eliminado' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: err.message });
  }
});

module.exports = router;


