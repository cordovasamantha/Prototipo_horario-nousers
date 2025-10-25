const express = require('express');
const router = express.Router();
const { query } = require('../config/database');

// GET /api/edificios
router.get('/', async (req, res) => {
  try {
    const edificios = await query(`
      SELECT id, nombre, codigo, descripcion, ubicacion, pisos, activo, fecha_creacion, fecha_actualizacion
      FROM edificios WHERE activo = true ORDER BY nombre ASC`);
    res.json({ success: true, data: edificios, count: edificios.length });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: error.message });
  }
});

// GET /api/edificios/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const edificios = await query(`
      SELECT id, nombre, codigo, descripcion, ubicacion, pisos, activo, fecha_creacion, fecha_actualizacion
      FROM edificios WHERE id = ? AND activo = true`, [id]);
    if (edificios.length === 0) return res.status(404).json({ success: false, message: 'Edificio no encontrado' });
    res.json({ success: true, data: edificios[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: error.message });
  }
});

// POST /api/edificios
router.post('/', async (req, res) => {
  try {
    const { nombre, codigo, descripcion, ubicacion, pisos } = req.body;
    if (!nombre || !codigo) return res.status(400).json({ success: false, message: 'El nombre y código son obligatorios' });
    const dup = await query('SELECT id FROM edificios WHERE codigo = ?', [codigo]);
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Ya existe un edificio con este código' });
    const result = await query('INSERT INTO edificios (nombre, codigo, descripcion, ubicacion, pisos) VALUES (?, ?, ?, ?, ?)', [nombre, codigo, descripcion || null, ubicacion || null, pisos || 1]);
    const nuevo = await query('SELECT id, nombre, codigo, descripcion, ubicacion, pisos, activo, fecha_creacion, fecha_actualizacion FROM edificios WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Edificio creado exitosamente', data: nuevo[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: error.message });
  }
});

// PUT /api/edificios/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, codigo, descripcion, ubicacion, pisos } = req.body;
    if (!nombre || !codigo) return res.status(400).json({ success: false, message: 'El nombre y código son obligatorios' });
    const existe = await query('SELECT id FROM edificios WHERE id = ? AND activo = true', [id]);
    if (existe.length === 0) return res.status(404).json({ success: false, message: 'Edificio no encontrado' });
    const dup = await query('SELECT id FROM edificios WHERE codigo = ? AND id != ?', [codigo, id]);
    if (dup.length > 0) return res.status(409).json({ success: false, message: 'Ya existe otro edificio con este código' });
    await query('UPDATE edificios SET nombre = ?, codigo = ?, descripcion = ?, ubicacion = ?, pisos = ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?', [nombre, codigo, descripcion || null, ubicacion || null, pisos || 1, id]);
    const actualizado = await query('SELECT id, nombre, codigo, descripcion, ubicacion, pisos, activo, fecha_creacion, fecha_actualizacion FROM edificios WHERE id = ?', [id]);
    res.json({ success: true, message: 'Edificio actualizado exitosamente', data: actualizado[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: error.message });
  }
});

// DELETE /api/edificios/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const existe = await query('SELECT id FROM edificios WHERE id = ? AND activo = true', [id]);
    if (existe.length === 0) return res.status(404).json({ success: false, message: 'Edificio no encontrado' });
    const salones = await query('SELECT id FROM salones WHERE edificio_id = ? AND activo = true', [id]);
    if (salones.length > 0) return res.status(409).json({ success: false, message: 'No se puede eliminar el edificio porque tiene salones asociados', salones_count: salones.length });
    await query('UPDATE edificios SET activo = false, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    res.json({ success: true, message: 'Edificio eliminado exitosamente' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: error.message });
  }
});

// GET /api/edificios/:id/salones
router.get('/:id/salones', async (req, res) => {
  try {
    const { id } = req.params;
    const salones = await query(`
      SELECT c.id, c.codigo, c.piso, c.numero_salon, c.capacidad, c.tipo_salon, c.equipamiento, c.activo, c.fecha_creacion, c.fecha_actualizacion
      FROM salones c WHERE c.edificio_id = ? AND c.activo = true ORDER BY c.piso ASC, c.numero_salon ASC`, [id]);
    res.json({ success: true, data: salones, count: salones.length });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error interno del servidor', error: error.message });
  }
});

module.exports = router;


