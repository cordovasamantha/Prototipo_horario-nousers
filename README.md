# 🎓 Gestor de Horarios Universitarios

Sistema web para la gestión de horarios académicos universitarios con interfaz moderna y funcionalidades completas.

## 📁 Estructura del Proyecto

```
Prototipo_horario/
├── frontend/                 # Frontend del sistema
│   ├── index.html           # Página principal
│   ├── styles.css           # Estilos del sistema
│   ├── script.js            # Lógica principal del frontend
│   ├── demo-*.html          # Archivos de demostración
│   └── test-*.html          # Archivos de prueba
├── server.js                # Servidor HTTP (Node.js)
└── README.md               # Este archivo
```

## 🚀 Cómo Ejecutar

1. **Instalar Node.js** (si no lo tienes)
2. **Ejecutar el servidor:**
   ```bash
   node server.js
   ```
3. **Abrir en el navegador:**
   ```
   http://localhost:3000
   ```

## ✨ Características

- ✅ **Gestión de Horarios** por carrera y ciclo
- ✅ **Administración de Catedráticos** por especialidad
- ✅ **Control de Salones** y edificios
- ✅ **Gestión de Carreras** y ciclos académicos
- ✅ **Exportación a PDF** (individual y por lotes)
- ✅ **Interfaz moderna** y responsiva
- ✅ **Almacenamiento local** (localStorage)

## 🛠️ Tecnologías

- **Frontend:** HTML5, CSS3, JavaScript (ES6+)
- **Backend:** Node.js (servidor HTTP simple)
- **Almacenamiento:** localStorage del navegador
- **UI:** Material Design Icons, Google Fonts

## 📋 Próximas Mejoras

- [ ] Conexión a base de datos MySQL
- [ ] API REST para el backend
- [ ] Autenticación de usuarios
- [ ] Sincronización en tiempo real
- [ ] Aplicación móvil

## 🔧 Desarrollo

El proyecto está organizado con una estructura frontend/backend separada para facilitar futuras mejoras y la integración con bases de datos.

### Archivos Principales

- `frontend/index.html` - Interfaz principal del sistema
- `frontend/script.js` - Lógica de negocio y manejo de datos
- `frontend/styles.css` - Estilos y diseño del sistema
- `server.js` - Servidor HTTP para servir archivos estáticos
