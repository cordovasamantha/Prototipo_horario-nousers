const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

// Importar configuración de base de datos
const { testConnection } = require('./config/database');

// Importar rutas
const edificiosRoutes = require('./routes/edificios');
const carrerasRoutes = require('./routes/carreras');
const ciclosRoutes = require('./routes/ciclos');
const cursosRoutes = require('./routes/cursos');
const catedraticosRoutes = require('./routes/catedraticos');
const salonesRoutes = require('./routes/salones');
const horariosRoutes = require('./routes/horarios');

const app = express();
const PORT = process.env.PORT || 3000;

// =============================================
// MIDDLEWARES
// =============================================

// Seguridad
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      // Permitir event handlers inline (onclick) temporalmente mientras migramos a listeners
      scriptSrcAttr: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
    },
  },
}));

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));

// Logging
app.use(morgan('combined'));

// Parse JSON
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// =============================================
// RUTAS DE API
// =============================================

// Ruta de salud del servidor
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Servidor funcionando correctamente',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Rutas de la API
app.use('/api/edificios', edificiosRoutes);
app.use('/api/carreras', carrerasRoutes);
app.use('/api/ciclos', ciclosRoutes);
app.use('/api/cursos', cursosRoutes);
app.use('/api/catedraticos', catedraticosRoutes);
app.use('/api/salones', salonesRoutes);
app.use('/api/horarios', horariosRoutes);

// =============================================
// SERVIR ARCHIVOS ESTÁTICOS (Frontend)
// =============================================

// Servir archivos estáticos del frontend (carpeta padre ../frontend)
const staticDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(staticDir));
console.log('📁 Sirviendo frontend desde:', staticDir);

// Ruta principal - servir index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// Ruta de fallback para SPA
app.get('*', (req, res) => {
  // Si es una ruta de API, devolver 404
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({
      success: false,
      message: 'Endpoint de API no encontrado'
    });
  }
  
  // Para otras rutas, servir el frontend
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// =============================================
// MANEJO DE ERRORES
// =============================================

// Middleware de manejo de errores
app.use((error, req, res, next) => {
  console.error('Error no manejado:', error);
  
  res.status(500).json({
    success: false,
    message: 'Error interno del servidor',
    error: process.env.NODE_ENV === 'development' ? error.message : 'Error interno'
  });
});

// =============================================
// INICIALIZACIÓN DEL SERVIDOR
// =============================================

async function startServer() {
  try {
    // Probar conexión a la base de datos
    console.log('🔍 Probando conexión a la base de datos...');
    const dbConnected = await testConnection();
    
    if (!dbConnected) {
      console.error('❌ No se pudo conectar a la base de datos. Verifica la configuración.');
      process.exit(1);
    }
    
    // Iniciar servidor
    app.listen(PORT, () => {
      console.log('🚀 Servidor iniciado exitosamente');
      console.log(`📡 Puerto: ${PORT}`);
      console.log(`🌐 URL: http://localhost:${PORT}`);
      console.log(`📊 API: http://localhost:${PORT}/api`);
      console.log(`🏥 Health: http://localhost:${PORT}/api/health`);
      console.log('⏹️  Presiona Ctrl+C para detener el servidor');
    });
    
  } catch (error) {
    console.error('❌ Error al iniciar el servidor:', error);
    process.exit(1);
  }
}

// Manejo de señales de terminación
process.on('SIGINT', () => {
  console.log('\n🛑 Recibida señal SIGINT. Cerrando servidor...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Recibida señal SIGTERM. Cerrando servidor...');
  process.exit(0);
});

// Iniciar el servidor
startServer();


