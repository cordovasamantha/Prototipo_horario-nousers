-- =============================================
-- ESQUEMA DE BASE DE DATOS - GESTOR DE HORARIOS (ESPAÑOL)
-- =============================================

CREATE DATABASE IF NOT EXISTS gestor_horarios CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gestor_horarios;

CREATE TABLE IF NOT EXISTS edificios (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL,
    codigo VARCHAR(10) NOT NULL UNIQUE,
    descripcion TEXT,
    ubicacion VARCHAR(200),
    pisos INT DEFAULT 1,
    activo BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS carreras (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(150) NOT NULL,
    codigo VARCHAR(20) NOT NULL UNIQUE,
    descripcion TEXT,
    duracion_anos INT DEFAULT 5,
    creditos_requeridos INT DEFAULT 150,
    activo BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS catedraticos (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    titulo VARCHAR(50),
    especialidad VARCHAR(100),
    email VARCHAR(150) UNIQUE,
    telefono VARCHAR(20),
    carrera_id INT,
    activo BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (carrera_id) REFERENCES carreras(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS salones (
    id INT PRIMARY KEY AUTO_INCREMENT,
    codigo VARCHAR(20) NOT NULL,
    edificio_id INT NOT NULL,
    piso INT DEFAULT 1,
    numero_salon VARCHAR(10),
    capacidad INT DEFAULT 30,
    tipo_salon ENUM('aula', 'laboratorio', 'auditorio', 'sala_conferencias') DEFAULT 'aula',
    equipamiento TEXT,
    activo BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (edificio_id) REFERENCES edificios(id) ON DELETE CASCADE,
    UNIQUE KEY unique_salon (edificio_id, codigo)
);

CREATE TABLE IF NOT EXISTS ciclos (
    id INT PRIMARY KEY AUTO_INCREMENT,
    carrera_id INT NOT NULL,
    numero_ciclo INT NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    activo BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (carrera_id) REFERENCES carreras(id) ON DELETE CASCADE,
    UNIQUE KEY unique_ciclo (carrera_id, numero_ciclo)
);

CREATE TABLE IF NOT EXISTS cursos (
    id INT PRIMARY KEY AUTO_INCREMENT,
    ciclo_id INT NOT NULL,
    codigo VARCHAR(20) NOT NULL,
    nombre VARCHAR(150) NOT NULL,
    creditos INT DEFAULT 3,
    prerrequisitos TEXT,
    descripcion TEXT,
    activo BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (ciclo_id) REFERENCES ciclos(id) ON DELETE CASCADE,
    UNIQUE KEY unique_curso (ciclo_id, codigo)
);

CREATE TABLE IF NOT EXISTS horarios (
    id INT PRIMARY KEY AUTO_INCREMENT,
    carrera_id INT NOT NULL,
    ciclo_id INT NOT NULL,
    semestre ENUM('I', 'II') NOT NULL,
    jornada ENUM('sabatina', 'dominical', 'matutina', 'vespertina', 'nocturna') NOT NULL,
    plan_ano INT NOT NULL,
    nombre VARCHAR(200) NOT NULL,
    datos_horario JSON NOT NULL,
    activo BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (carrera_id) REFERENCES carreras(id) ON DELETE CASCADE,
    FOREIGN KEY (ciclo_id) REFERENCES ciclos(id) ON DELETE CASCADE,
    UNIQUE KEY unique_horario (carrera_id, ciclo_id, semestre, jornada, plan_ano)
);

CREATE TABLE IF NOT EXISTS elementos_horario (
    id INT PRIMARY KEY AUTO_INCREMENT,
    horario_id INT NOT NULL,
    seccion VARCHAR(10) NOT NULL,
    dia_semana ENUM('lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo') NOT NULL,
    hora_slot VARCHAR(20) NOT NULL,
    curso_id INT,
    catedratico_id INT,
    salon_id INT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (horario_id) REFERENCES horarios(id) ON DELETE CASCADE,
    FOREIGN KEY (curso_id) REFERENCES cursos(id) ON DELETE SET NULL,
    FOREIGN KEY (catedratico_id) REFERENCES catedraticos(id) ON DELETE SET NULL,
    FOREIGN KEY (salon_id) REFERENCES salones(id) ON DELETE SET NULL,
    UNIQUE KEY unique_elemento_horario (horario_id, seccion, dia_semana, hora_slot)
);

CREATE INDEX idx_catedraticos_carrera ON catedraticos(carrera_id);
CREATE INDEX idx_salones_edificio ON salones(edificio_id);
CREATE INDEX idx_ciclos_carrera ON ciclos(carrera_id);
CREATE INDEX idx_cursos_ciclo ON cursos(ciclo_id);
CREATE INDEX idx_horarios_carrera ON horarios(carrera_id);
CREATE INDEX idx_horarios_ciclo ON horarios(ciclo_id);
CREATE INDEX idx_elementos_horario ON elementos_horario(horario_id);

-- Datos iniciales
INSERT INTO edificios (nombre, codigo, descripcion, ubicacion, pisos) VALUES
('Edificio A', 'A', 'Edificio principal de aulas', 'Campus Central', 3),
('Edificio B', 'B', 'Edificio de laboratorios', 'Campus Central', 2),
('Edificio C', 'C', 'Edificio de oficinas administrativas', 'Campus Central', 4);

INSERT INTO carreras (nombre, codigo, descripcion, duracion_anos, creditos_requeridos) VALUES
('Ingeniería en Sistemas', 'IS', 'Carrera de Ingeniería en Sistemas de Información', 5, 150),
('Licenciatura en Informática', 'LI', 'Carrera de Licenciatura en Informática', 4, 120),
('Ingeniería Industrial', 'II', 'Carrera de Ingeniería Industrial', 5, 150),
('Administración de Empresas', 'AE', 'Carrera de Administración de Empresas', 4, 120);

INSERT INTO ciclos (carrera_id, numero_ciclo, nombre, descripcion) VALUES
(1, 1, 'Ciclo 1', 'Primer ciclo - Fundamentos'),
(1, 2, 'Ciclo 2', 'Segundo ciclo - Programación básica'),
(1, 3, 'Ciclo 3', 'Tercer ciclo - Estructuras de datos'),
(1, 4, 'Ciclo 4', 'Cuarto ciclo - Bases de datos'),
(1, 5, 'Ciclo 5', 'Quinto ciclo - Redes de computadoras'),
(1, 6, 'Ciclo 6', 'Sexto ciclo - Ingeniería de software'),
(1, 7, 'Ciclo 7', 'Séptimo ciclo - Sistemas distribuidos'),
(1, 8, 'Ciclo 8', 'Octavo ciclo - Inteligencia artificial'),
(1, 9, 'Ciclo 9', 'Noveno ciclo - Proyecto de graduación I'),
(1, 10, 'Ciclo 10', 'Décimo ciclo - Proyecto de graduación II');

INSERT INTO salones (codigo, edificio_id, piso, numero_salon, capacidad, tipo_salon, equipamiento) VALUES
('A101', 1, 1, '101', 30, 'aula', 'Pizarra, proyector'),
('A102', 1, 1, '102', 30, 'aula', 'Pizarra, proyector'),
('A201', 1, 2, '201', 40, 'aula', 'Pizarra, proyector, aire acondicionado'),
('A202', 1, 2, '202', 40, 'aula', 'Pizarra, proyector, aire acondicionado'),
('B101', 2, 1, '101', 25, 'laboratorio', 'Computadoras, proyector, red'),
('B102', 2, 1, '102', 25, 'laboratorio', 'Computadoras, proyector, red'),
('C101', 3, 1, '101', 50, 'auditorio', 'Sistema de sonido, proyector, aire acondicionado');

INSERT INTO catedraticos (nombre, apellido, titulo, especialidad, email, telefono, carrera_id) VALUES
('Juan', 'García', 'Dr.', 'Sistemas Distribuidos', 'juan.garcia@umg.edu.gt', '555-0001', 1),
('María', 'Pérez', 'Ing.', 'Programación Avanzada', 'maria.perez@umg.edu.gt', '555-0002', 1),
('Carlos', 'López', 'MSc.', 'Bases de Datos', 'carlos.lopez@umg.edu.gt', '555-0003', 1),
('Ana', 'Díaz', 'Lic.', 'Redes de Computadoras', 'ana.diaz@umg.edu.gt', '555-0004', 1),
('Roberto', 'Rodríguez', 'Dr.', 'Inteligencia Artificial', 'roberto.rodriguez@umg.edu.gt', '555-0005', 1);

INSERT INTO cursos (ciclo_id, codigo, nombre, creditos, prerrequisitos, descripcion) VALUES
(1, 'MAT101', 'Matemáticas I', 4, '', 'Fundamentos de matemáticas'),
(1, 'FIS101', 'Física I', 4, '', 'Fundamentos de física'),
(1, 'PROG101', 'Introducción a la Programación', 5, '', 'Conceptos básicos de programación'),
(1, 'ING101', 'Inglés Técnico I', 3, '', 'Inglés para ingeniería'),
(1, 'HUM101', 'Humanidades', 2, '', 'Formación humanística');

