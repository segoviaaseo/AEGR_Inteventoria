-- 1. Extensiones
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Tabla de Perfiles y Roles (Multiusuario)
CREATE TABLE IF NOT EXISTS public.perfiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  nombre_completo TEXT NOT NULL,
  cargo TEXT,
  area TEXT,
  rol TEXT DEFAULT 'operativo' CHECK (rol IN ('admin', 'operativo', 'lector')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabla de Visitas / Informes (Interventoría y Auditoría)
CREATE TABLE IF NOT EXISTS public.visitas (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  entidad TEXT NOT NULL CHECK (entidad IN ('Tru Risk (Interventoría)', 'Consultoría Zomac (Auditoría AEGR)')),
  radicado TEXT NOT NULL,
  fecha_visita DATE NOT NULL,
  fecha_informe DATE NOT NULL,
  fecha_limite_respuesta DATE,
  estado_general TEXT DEFAULT 'Pendiente' CHECK (estado_general IN ('Pendiente', 'En Proceso', 'Respondido', 'Cerrado')),
  observaciones_generales TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Tabla de Hallazgos y Plan de Mejoramiento
CREATE TABLE IF NOT EXISTS public.hallazgos (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  visita_id UUID REFERENCES public.visitas(id) ON DELETE CASCADE NOT NULL,
  componente TEXT NOT NULL,
  aspecto_evaluado TEXT NOT NULL,
  soporte_normativo TEXT,
  nivel_cumplimiento TEXT NOT NULL CHECK (nivel_cumplimiento IN ('No Cumple (Rojo)', 'Cumplimiento Parcial / Recomendación (Amarillo)', 'Cumple (Verde)')),
  descripcion_hallazgo TEXT NOT NULL,
  accion_correctiva TEXT,
  responsable_area TEXT,
  fecha_compromiso DATE,
  estado_subsanacion TEXT DEFAULT 'Abierto' CHECK (estado_subsanacion IN ('Abierto', 'En Ejecución', 'Subsanado', 'Cerrado')),
  respuesta_oficial TEXT,
  updated_by UUID REFERENCES public.perfiles(id),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Tabla de Evidencias (Fotos, Actas, PDFs de soporte)
CREATE TABLE IF NOT EXISTS public.evidencias (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  hallazgo_id UUID REFERENCES public.hallazgos(id) ON DELETE CASCADE NOT NULL,
  archivo_url TEXT NOT NULL,
  nombre_archivo TEXT NOT NULL,
  tipo_archivo TEXT,
  descripcion TEXT,
  subido_por UUID REFERENCES public.perfiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Habilitar Seguridad a Nivel de Fila (RLS)
ALTER TABLE public.perfiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hallazgos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidencias ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios autenticados ven perfiles" ON public.perfiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Usuarios actualizan su perfil" ON public.perfiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "Acceso total visitas a autenticados" ON public.visitas FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Acceso total hallazgos a autenticados" ON public.hallazgos FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Acceso total evidencias a autenticados" ON public.evidencias FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 7. Bucket de Storage para Evidencias (Fotos desde celular/PC y PDFs)
INSERT INTO storage.buckets (id, name, public) VALUES ('evidencias-aseo', 'evidencias-aseo', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Subida de evidencias autenticados" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'evidencias-aseo');
CREATE POLICY "Lectura publica de evidencias" ON storage.objects FOR SELECT TO public USING (bucket_id = 'evidencias-aseo');

-- 8. Datos Iniciales Basados en los Informes Reales de Segovia Aseo
INSERT INTO public.visitas (id, entidad, radicado, fecha_visita, fecha_informe, fecha_limite_respuesta, estado_general) VALUES
('11111111-1111-1111-1111-111111111111', 'Tru Risk (Interventoría)', 'INS-027-2026', '2026-11-12', '2026-12-11', '2027-01-04', 'Pendiente'),
('22222222-2222-2222-2222-222222222222', 'Tru Risk (Interventoría)', 'INS-025-2026', '2026-10-19', '2026-11-07', '2026-11-30', 'En Proceso'),
('33333333-3333-3333-3333-333333333333', 'Consultoría Zomac (Auditoría AEGR)', 'ZMC-073-2026', '2026-07-29', '2026-08-10', '2026-09-01', 'En Proceso'),
('44444444-4444-4444-4444-444444444444', 'Tru Risk (Interventoría)', 'INS-024-2026', '2026-10-19', '2026-11-07', '2026-11-30', 'En Proceso'),
('55555555-5555-5555-5555-555555555555', 'Consultoría Zomac (Auditoría AEGR)', 'ZMC-028-2026', '2026-03-17', '2026-03-30', '2026-04-21', 'En Proceso')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.hallazgos (visita_id, componente, aspecto_evaluado, soporte_normativo, nivel_cumplimiento, descripcion_hallazgo, responsable_area, estado_subsanacion) VALUES
('11111111-1111-1111-1111-111111111111', 'Barrido', 'Uso y estado de la Pesa', 'Art. 2 Decreto 2981 de 2013', 'No Cumple (Rojo)', 'El instrumento de pesaje de la operaria Patricia Areiza presentó una holgura de 2 Kg y reportaba el peso tal como le registraba.', 'Coordinación de Aseo', 'Abierto'),
('11111111-1111-1111-1111-111111111111', 'Recolección', 'Elementos distintivos del vehículo', 'Art. 28 y 37 Decreto 2981 de 2013', 'No Cumple (Rojo)', 'El vehículo OMK 418 el día del recorrido no contaba con los respectivos logotipos identificadores de la ESP.', 'Parque Automotor', 'Abierto'),
('11111111-1111-1111-1111-111111111111', 'Disposición Final', 'Cobertura diaria de residuos', 'Art. 2.3.2.3.14 Decreto 1784 de 2017', 'No Cumple (Rojo)', 'No se evidencia la debida cobertura diaria de los residuos sólidos con tierra ni con material sintético en Vera II.', 'Relleno Sanitario Vera II', 'Abierto'),
('11111111-1111-1111-1111-111111111111', 'Disposición Final', 'Sistema de tratamiento de lixiviados', 'Art. 2.3.2.3.14 Decreto 1784 de 2017', 'No Cumple (Rojo)', 'Derrame de lixiviado en la parte baja de la caja principal y sólidos gruesos en laguna de oxidación. Evaluar descarga de lodos STARnD.', 'Relleno Sanitario Vera II', 'Abierto'),
('22222222-2222-2222-2222-222222222222', 'SG-SST', 'Extintor y retrovisor LHJ 747', 'Decreto 1072 de 2015 / Dec. 2981', 'No Cumple (Rojo)', 'Extintor del compactador LHJ 747 despresurizado, espejo retrovisor sujeto con cabuya y luz gálibo trasera izquierda averiada.', 'Mantenimiento / SG-SST', 'En Ejecución'),
('33333333-3333-3333-3333-333333333333', 'Corte de Césped', 'Valla informativa y demarcación', 'Art. 69 Decreto 2981 de 2013', 'No Cumple (Rojo)', 'No se cuenta con valla informativa (PQRS, web, objeto) ni malla de protección para aislar tránsito peatonal en Unidad Deportiva.', 'Coordinación de Aseo', 'En Ejecución'),
('44444444-4444-4444-4444-444444444444', 'Recolección', 'Derrame de lixiviados en compactación', 'Art. 38 Decreto 2981 de 2013', 'No Cumple (Rojo)', 'Derrame de lixiviados en dos puntos del sector comercial durante compactación (vehículos OMK 418 y LHJ 747).', 'Parque Automotor', 'En Ejecución'),
('55555555-5555-5555-5555-555555555555', 'Recolección', 'Punto crítico acopio La Estrella', 'Art. 46 Decreto 2981 de 2013', 'Cumplimiento Parcial / Recomendación (Amarillo)', 'Acumulación de residuos dispersos en punto de acopio La Estrella y necesidad de limpieza del techo.', 'Coordinación de Aseo', 'En Ejecución');
