# 🔍 Validaciones de Horarios - Documentación

## 📋 Resumen

Se han implementado validaciones robustas para evitar conflictos en los horarios universitarios. Estas validaciones se ejecutan tanto en el backend (API) como en el frontend antes de guardar cualquier horario.

## ✅ Validaciones Implementadas

### 1. 👨‍🏫 **Conflicto de Catedráticos**
- **Problema**: Un catedrático no puede estar en múltiples secciones al mismo tiempo
- **Ejemplo**: Si el Prof. García está de 7:00-9:00 en la Sección A, no puede estar de 7:00-9:00 en la Sección B
- **Mensaje de error**: `"El catedrático Juan García está asignado en múltiples secciones el sabado de 07:00-09:00"`

### 2. 📚 **Cursos Duplicados en Sección**
- **Problema**: Un curso no puede aparecer dos veces en la misma sección
- **Ejemplo**: La materia "Matemáticas I" no puede estar dos veces en la Sección A
- **Mensaje de error**: `"El curso MAT101 - Matemáticas I está duplicado en la sección A"`

### 3. 🏫 **Conflicto de Salones**
- **Problema**: Un salón no puede estar ocupado por múltiples secciones al mismo tiempo
- **Ejemplo**: El Salón A101 no puede estar ocupado por la Sección A y B simultáneamente
- **Mensaje de error**: `"El salón A101 está ocupado en múltiples secciones el sabado de 07:00-09:00"`

## 🔧 Implementación Técnica

### Backend (API)

#### Endpoints Nuevos:
- `POST /api/horarios/validate` - Validar horario sin guardarlo
- `POST /api/horarios/:id/items` - Guardar items con validación automática

#### Funciones de Validación:
```javascript
// Validar conflictos de catedráticos
async function validateTeacherConflicts(items, horarioId)

// Validar cursos duplicados
async function validateCourseDuplicates(items)

// Validar conflictos de salones
async function validateClassroomConflicts(items)

// Ejecutar todas las validaciones
async function validateScheduleItems(items, horarioId)
```

### Frontend

#### Funciones Actualizadas:
```javascript
// Validar horario usando API del backend
async function validateScheduleComplete()

// Manejar errores de validación en guardado
async function apiReplaceItems(scheduleId, items)

// Validar sin guardar
async function apiValidateSchedule(items, scheduleId)
```

## 🚀 Cómo Usar

### 1. Validación Automática
Las validaciones se ejecutan automáticamente cuando:
- Se guarda un horario (botón "Guardar Horario")
- Se valida un horario (botón "Validar Horario")

### 2. Validación Manual
```javascript
// Validar items específicos
const items = [
  {
    section: 'A',
    day_of_week: 'sabado',
    hour_slot: '07:00-09:00',
    course_id: 1,
    teacher_id: 1,
    classroom_id: 1
  }
];

const validation = await apiValidateSchedule(items);
if (!validation.success) {
  console.log('Errores:', validation.formatted_errors);
}
```

## 📊 Respuesta de Validación

### Respuesta Exitosa:
```json
{
  "success": true,
  "message": "El horario es válido",
  "validation_errors": [],
  "error_count": 0
}
```

### Respuesta con Errores:
```json
{
  "success": false,
  "message": "El horario tiene conflictos que deben resolverse",
  "validation_errors": [
    {
      "type": "teacher_conflict",
      "message": "El catedrático Juan García está asignado en múltiples secciones el sabado de 07:00-09:00",
      "teacher_id": 1,
      "day": "sabado",
      "hour": "07:00-09:00",
      "section": "B"
    }
  ],
  "error_count": 1
}
```

## 🧪 Pruebas

Para probar las validaciones, ejecuta:

```bash
cd backend
node test-validations.js
```

Este script probará:
1. Conflicto de catedráticos
2. Cursos duplicados
3. Conflictos de salones
4. Horario válido

## 🎯 Beneficios

1. **Prevención de Conflictos**: Evita horarios imposibles de ejecutar
2. **Mejor UX**: Mensajes de error claros y específicos
3. **Validación en Tiempo Real**: Se puede validar antes de guardar
4. **Escalabilidad**: Fácil agregar nuevas validaciones
5. **Consistencia**: Misma lógica en frontend y backend

## 🔮 Futuras Mejoras

- Validación de capacidad de salones
- Validación de disponibilidad de catedráticos
- Validación de prerrequisitos de cursos
- Validación de carga horaria por catedrático
- Validación de horarios entre diferentes carreras

## 📝 Notas Importantes

- Las validaciones se ejecutan en el backend para garantizar consistencia
- Los errores se formatean en el frontend para mejor presentación
- Se mantiene compatibilidad con el código existente
- Las validaciones son asíncronas para mejor rendimiento


