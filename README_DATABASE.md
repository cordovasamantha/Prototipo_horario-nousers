# 🗄️ Configuración de Base de Datos

## 📋 Requisitos Previos

1. **MySQL 8.0+** instalado y ejecutándose
2. **Node.js 16+** instalado
3. **npm** o **yarn** para gestión de dependencias

## 🚀 Instalación y Configuración

### 1. Instalar Dependencias

```bash
npm install
```

### 2. Configurar Base de Datos

1. **Crear la base de datos:**
   ```sql
   -- Ejecutar en MySQL
   CREATE DATABASE gestor_horarios CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. **Importar el esquema:**
   ```bash
   mysql -u root -p gestor_horarios < backend/database/schema.sql
   ```

3. **Configurar variables de entorno:**
   - Copia `.env.example` a `.env`
   - Ajusta las credenciales de tu base de datos:
   ```env
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=tu_password_aqui
   DB_NAME=gestor_horarios
   ```

### 3. Iniciar el Servidor

```bash
# Modo desarrollo (con nodemon)
npm run dev

# Modo producción
npm start
```

## 📊 Estructura de la Base de Datos

### Tablas Principales (ordenadas por dependencias):

1. **🏢 edificios** - Edificios (SIN RELACIONES)
2. **🎓 carreras** - Carreras (SIN RELACIONES)
3. **👨‍🏫 catedraticos** - Catedráticos (depende de carreras)
4. **🏫 salones** - Salones (depende de edificios)
5. **📚 ciclos** - Ciclos (depende de carreras)
6. **📖 cursos** - Cursos (depende de ciclos)
7. **📅 horarios** - Horarios (depende de carreras, ciclos)
8. **📋 elementos_horario** - Elementos del horario (depende de horarios)

## 🔗 Endpoints de la API

### Edificios (edificios)

- `GET /api/edificios` - Obtener todos los edificios
- `GET /api/edificios/:id` - Obtener un edificio por ID
- `POST /api/edificios` - Crear un nuevo edificio
- `PUT /api/edificios/:id` - Actualizar un edificio
- `DELETE /api/edificios/:id` - Eliminar un edificio
- `GET /api/edificios/:id/salones` - Obtener salones de un edificio

### Ejemplo de Uso

```bash
# Obtener todos los edificios
curl http://localhost:3000/api/edificios

# Crear un nuevo edificio
curl -X POST http://localhost:3000/api/edificios \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Edificio D",
    "code": "D",
    "description": "Edificio de posgrado",
    "location": "Campus Norte",
    "floors": 5
  }'
```

## 🧪 Pruebas

### Verificar Conexión

```bash
curl http://localhost:3000/api/health
```

### Probar CRUD de Edificios

```bash
# 1. Crear edificio
curl -X POST http://localhost:3000/api/buildings \
  -H "Content-Type: application/json" \
  -d '{"name": "Edificio Test", "code": "TEST"}'

# 2. Obtener edificios
curl http://localhost:3000/api/buildings

# 3. Actualizar edificio (usar el ID devuelto)
curl -X PUT http://localhost:3000/api/edificios/1 \
  -H "Content-Type: application/json" \
  -d '{"name": "Edificio Test Actualizado", "code": "TEST"}'

# 4. Eliminar edificio
curl -X DELETE http://localhost:3000/api/edificios/1
```

## 🔧 Solución de Problemas

### Error de Conexión a MySQL

1. Verificar que MySQL esté ejecutándose
2. Verificar credenciales en `.env`
3. Verificar que la base de datos exista

### Error de Puerto en Uso

```bash
# Cambiar puerto en .env
PORT=3001
```

### Error de Permisos

```bash
# Dar permisos al usuario de MySQL
GRANT ALL PRIVILEGES ON gestor_horarios.* TO 'tu_usuario'@'localhost';
FLUSH PRIVILEGES;
```

## 📝 Próximos Pasos

1. ✅ Crear tabla `buildings` y su CRUD
2. 🔄 Crear tabla `careers` y su CRUD
3. ⏳ Crear tabla `teachers` y su CRUD
4. ⏳ Crear tabla `classrooms` y su CRUD
5. ⏳ Crear tabla `cycles` y su CRUD
6. ⏳ Crear tabla `courses` y su CRUD
7. ⏳ Crear tabla `schedules` y su CRUD
8. ⏳ Integrar frontend con la API
