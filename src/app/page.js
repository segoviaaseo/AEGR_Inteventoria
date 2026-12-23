'use client';

import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import {
  CheckCircle2, AlertTriangle, XCircle, Camera, FileText,
  Plus, LogOut, ShieldCheck, Download
} from 'lucide-react';

export default function ControlInterventoriaApp() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [visitas, setVisitas] = useState([]);
  const [hallazgos, setHallazgos] = useState([]);
  const [filtroEntidad, setFiltroEntidad] = useState('TODAS');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [hallazgoActivo, setHallazgoActivo] = useState(null);
  const [modalNuevaVisita, setModalNuevaVisita] = useState(false);
  const [modalNuevoHallazgo, setModalNuevoHallazgo] = useState(false);

  const [accionCorrectiva, setAccionCorrectiva] = useState('');
  const [respuestaOficial, setRespuestaOficial] = useState('');
  const [estadoSubsanacion, setEstadoSubsanacion] = useState('En Ejecución');
  const [responsableArea, setResponsableArea] = useState('');
  const [fechaCompromiso, setFechaCompromiso] = useState('');
  const [subiendoArchivo, setSubiendoArchivo] = useState(false);

  const [nuevaVisita, setNuevaVisita] = useState({
    entidad: 'Tru Risk (Interventoría)',
    radicado: '',
    fecha_visita: '',
    fecha_informe: '',
    fecha_limite_respuesta: ''
  });

  const [nuevoHallazgo, setNuevoHallazgo] = useState({
    visita_id: '',
    componente: 'Disposición Final',
    aspecto_evaluado: '',
    soporte_normativo: '',
    nivel_cumplimiento: 'No Cumple (Rojo)',
    descripcion_hallazgo: '',
    responsable_area: 'Coordinación Operativa'
  });

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) cargarDatos();
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) cargarDatos();
    });

    return () => subscription.unsubscribe();
  }, []);

  async function cargarDatos() {
    const { data: vData } = await supabase
      .from('visitas')
      .select('*')
      .order('fecha_informe', { ascending: false });
    if (vData) setVisitas(vData);

    const { data: hData } = await supabase
      .from('hallazgos')
      .select('*, visitas(entidad, radicado, fecha_visita), evidencias(*)')
      .order('updated_at', { ascending: false });
    if (hData) setHallazgos(hData);
  }

  async function handleLogin(e) {
    e.preventDefault();
    setAuthLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) alert('Error de acceso: ' + error.message);
    setAuthLoading(false);
  }

  async function crearVisita(e) {
    e.preventDefault();
    const { error } = await supabase.from('visitas').insert([nuevaVisita]);
    if (error) return alert(error.message);
    setModalNuevaVisita(false);
    setNuevaVisita({ entidad: 'Tru Risk (Interventoría)', radicado: '', fecha_visita: '', fecha_informe: '', fecha_limite_respuesta: '' });
    cargarDatos();
  }

  async function crearHallazgo(e) {
    e.preventDefault();
    const { error } = await supabase.from('hallazgos').insert([nuevoHallazgo]);
    if (error) return alert(error.message);
    setModalNuevoHallazgo(false);
    cargarDatos();
  }

  function abrirGestionHallazgo(h) {
    setHallazgoActivo(h);
    setAccionCorrectiva(h.accion_correctiva || '');
    setRespuestaOficial(h.respuesta_oficial || '');
    setEstadoSubsanacion(h.estado_subsanacion || 'Abierto');
    setResponsableArea(h.responsable_area || '');
    setFechaCompromiso(h.fecha_compromiso || '');
  }

  async function guardarSubsanacion() {
    const { error } = await supabase
      .from('hallazgos')
      .update({
        accion_correctiva: accionCorrectiva,
        respuesta_oficial: respuestaOficial,
        estado_subsanacion: estadoSubsanacion,
        responsable_area: responsableArea,
        fecha_compromiso: fechaCompromiso || null,
        updated_at: new Date().toISOString()
      })
      .eq('id', hallazgoActivo.id);

    if (error) return alert('Error al guardar: ' + error.message);
    await cargarDatos();
    setHallazgoActivo(null);
  }

  async function subirEvidencia(e) {
    const file = e.target.files[0];
    if (!file || !hallazgoActivo) return;

    setSubiendoArchivo(true);
    const fileExt = file.name.split('.').pop();
    const fileName = `${hallazgoActivo.id}/${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('evidencias-aseo')
      .upload(fileName, file);

    if (uploadError) {
      alert('Error subiendo evidencia: ' + uploadError.message);
      setSubiendoArchivo(false);
      return;
    }

    const { data: publicUrlData } = supabase.storage
      .from('evidencias-aseo')
      .getPublicUrl(fileName);

    await supabase.from('evidencias').insert([{
      hallazgo_id: hallazgoActivo.id,
      archivo_url: publicUrlData.publicUrl,
      nombre_archivo: file.name,
      tipo_archivo: file.type
    }]);

    setSubiendoArchivo(false);
    await cargarDatos();
    const { data: actualizado } = await supabase
      .from('hallazgos')
      .select('*, visitas(entidad, radicado, fecha_visita), evidencias(*)')
      .eq('id', hallazgoActivo.id)
      .single();
    if (actualizado) setHallazgoActivo(actualizado);
  }

  function exportarPlanMejoramientoCSV() {
    const headers = ['Entidad', 'Radicado', 'Componente', 'Aspecto', 'Normativa', 'Nivel', 'Hallazgo', 'Accion Correctiva', 'Respuesta Oficial', 'Responsable', 'Fecha Compromiso', 'Estado', 'Evidencias URL'];
    const rows = hallazgosFiltrados.map(h => [
      `"${h.visitas?.entidad || ''}"`,
      `"${h.visitas?.radicado || ''}"`,
      `"${h.componente}"`,
      `"${h.aspecto_evaluado}"`,
      `"${h.soporte_normativo || ''}"`,
      `"${h.nivel_cumplimiento}"`,
      `"${h.descripcion_hallazgo.replace(/"/g, '""')}"`,
      `"${(h.accion_correctiva || '').replace(/"/g, '""')}"`,
      `"${(h.respuesta_oficial || '').replace(/"/g, '""')}"`,
      `"${h.responsable_area || ''}"`,
      `"${h.fecha_compromiso || ''}"`,
      `"${h.estado_subsanacion}"`,
      `"${(h.evidencias || []).map(ev => ev.archivo_url).join(' | ')}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF"
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Plan_Mejoramiento_Segovia_Aseo_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white max-w-md w-full rounded-2xl shadow-lg p-6 border border-slate-200">
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-emerald-600 p-3 rounded-xl text-white">
              <ShieldCheck size={28} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800">Segovia Aseo S.A. E.S.P.</h1>
              <p className="text-xs text-slate-500">Control de Interventoría (Tru Risk) y Auditoría (Zomac)</p>
            </div>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Correo Corporativo</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@segoviaaseo.com.co"
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Contraseña</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 rounded-lg transition"
            >
              {authLoading ? 'Ingresando...' : 'Iniciar Sesión'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const hallazgosFiltrados = hallazgos.filter(h => {
    const cumpleEntidad = filtroEntidad === 'TODAS' || h.visitas?.entidad === filtroEntidad;
    const cumpleEstado = filtroEstado === 'TODOS' || h.estado_subsanacion === filtroEstado;
    return cumpleEntidad && cumpleEstado;
  });

  const stats = {
    abiertos: hallazgos.filter(h => h.estado_subsanacion === 'Abierto').length,
    enEjecucion: hallazgos.filter(h => h.estado_subsanacion === 'En Ejecución').length,
    subsanados: hallazgos.filter(h => h.estado_subsanacion === 'Subsanado' || h.estado_subsanacion === 'Cerrado').length
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-20">
      <header className="bg-emerald-800 text-white sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="text-emerald-300" size={26} />
            <div>
              <h1 className="font-bold text-base sm:text-lg leading-tight">Segovia Aseo S.A. E.S.P.</h1>
              <p className="text-[11px] text-emerald-200">Interventoría Tru Risk & Auditoría Zomac</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={exportarPlanMejoramientoCSV}
              className="bg-emerald-700 hover:bg-emerald-600 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5"
            >
              <Download size={15} />
              <span className="hidden sm:inline">Exportar Plan</span>
            </button>
            <button
              onClick={() => supabase.auth.signOut()}
              className="p-2 hover:bg-emerald-700 rounded-lg text-emerald-200"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 pt-5 space-y-5">
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white p-3.5 rounded-xl border border-red-200 shadow-sm">
            <div className="flex items-center justify-between text-red-600 mb-1">
              <span className="text-xs font-semibold uppercase">Abiertos</span>
              <XCircle size={18} />
            </div>
            <p className="text-2xl font-bold text-slate-800">{stats.abiertos}</p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-amber-200 shadow-sm">
            <div className="flex items-center justify-between text-amber-600 mb-1">
              <span className="text-xs font-semibold uppercase">En Proceso</span>
              <AlertTriangle size={18} />
            </div>
            <p className="text-2xl font-bold text-slate-800">{stats.enEjecucion}</p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-emerald-200 shadow-sm">
            <div className="flex items-center justify-between text-emerald-600 mb-1">
              <span className="text-xs font-semibold uppercase">Subsanados</span>
              <CheckCircle2 size={18} />
            </div>
            <p className="text-2xl font-bold text-slate-800">{stats.subsanados}</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3 justify-between">
          <div className="flex flex-wrap gap-2">
            <select
              value={filtroEntidad}
              onChange={(e) => setFiltroEntidad(e.target.value)}
              className="text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="TODAS">Todas las Entidades</option>
              <option value="Tru Risk (Interventoría)">Tru Risk (Interventoría)</option>
              <option value="Consultoría Zomac (Auditoría AEGR)">Consultoría Zomac (Auditoría AEGR)</option>
            </select>

            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="TODOS">Todos los Estados</option>
              <option value="Abierto">Abierto</option>
              <option value="En Ejecución">En Ejecución</option>
              <option value="Subsanado">Subsanado</option>
              <option value="Cerrado">Cerrado</option>
            </select>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setModalNuevaVisita(true)}
              className="flex-1 sm:flex-none bg-slate-800 hover:bg-slate-900 text-white text-xs sm:text-sm font-medium px-3.5 py-2 rounded-lg flex items-center justify-center gap-1.5"
            >
              <Plus size={16} /> Nueva Visita / Oficio
            </button>
            <button
              onClick={() => {
                if (visitas.length > 0) setNuevoHallazgo({ ...nuevoHallazgo, visita_id: visitas[0].id });
                setModalNuevoHallazgo(true);
              }}
              className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-medium px-3.5 py-2 rounded-lg flex items-center justify-center gap-1.5"
            >
              <Plus size={16} /> Nuevo Hallazgo
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {hallazgosFiltrados.map((h) => {
            const esRojo = h.nivel_cumplimiento.includes('Rojo');
            const esSubsanado = h.estado_subsanacion === 'Subsanado' || h.estado_subsanacion === 'Cerrado';

            return (
              <div
                key={h.id}
                onClick={() => abrirGestionHallazgo(h)}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      h.visitas?.entidad?.includes('Tru Risk')
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-purple-100 text-purple-800'
                    }`}>
                      {h.visitas?.entidad} • {h.visitas?.radicado}
                    </span>

                    <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                      esSubsanado ? 'bg-emerald-100 text-emerald-800' :
                      h.estado_subsanacion === 'En Ejecución' ? 'bg-amber-100 text-amber-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {h.estado_subsanacion}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mb-1">
                    <span className={`w-2.5 h-2.5 rounded-full ${esRojo ? 'bg-red-500' : 'bg-amber-400'}`} />
                    <h3 className="font-bold text-slate-900 text-sm">
                      {h.componente} — {h.aspecto_evaluado}
                    </h3>
                  </div>

                  {h.soporte_normativo && (
                    <p className="text-xs text-slate-500 mb-2 font-medium">
                      Norma: {h.soporte_normativo}
                    </p>
                  )}

                  <p className="text-xs sm:text-sm text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100 mb-3">
                    {h.descripcion_hallazgo}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Resp: <strong className="text-slate-700">{h.responsable_area || 'Sin asignar'}</strong></span>
                  <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                    <Camera size={14} /> {h.evidencias?.length || 0} evidencias
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {hallazgoActivo && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-2xl rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto p-5 space-y-4">
            <div className="flex justify-between items-start border-b pb-3">
              <div>
                <span className="text-xs font-bold text-emerald-700 uppercase">
                  {hallazgoActivo.visitas?.radicado} • {hallazgoActivo.componente}
                </span>
                <h2 className="text-lg font-bold text-slate-900">{hallazgoActivo.aspecto_evaluado}</h2>
              </div>
              <button onClick={() => setHallazgoActivo(null)} className="text-slate-400 hover:text-slate-700 text-xl font-bold px-2">✕</button>
            </div>

            <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg text-xs sm:text-sm text-slate-800">
              <strong>Hallazgo reportado:</strong> {hallazgoActivo.descripcion_hallazgo}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Estado Subsanación</label>
                <select
                  value={estadoSubsanacion}
                  onChange={(e) => setEstadoSubsanacion(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                >
                  <option value="Abierto">Abierto</option>
                  <option value="En Ejecución">En Ejecución</option>
                  <option value="Subsanado">Subsanado</option>
                  <option value="Cerrado">Cerrado (Aprobado)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Área / Responsable</label>
                <input
                  type="text"
                  value={responsableArea}
                  onChange={(e) => setResponsableArea(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha Compromiso</label>
                <input
                  type="date"
                  value={fechaCompromiso}
                  onChange={(e) => setFechaCompromiso(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Actividad del Plan de Mejoramiento (Acción Correctiva / Preventiva)
              </label>
              <textarea
                rows={2}
                value={accionCorrectiva}
                onChange={(e) => setAccionCorrectiva(e.target.value)}
                placeholder="Ej: Se realiza calibración y entrega de pesa digital nueva a la operaria..."
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Respuesta Oficial para Oficio (Tru Risk / Zomac)
              </label>
              <textarea
                rows={3}
                value={respuestaOficial}
                onChange={(e) => setRespuestaOficial(e.target.value)}
                placeholder="Redacte aquí la respuesta formal que irá en el oficio de descargo..."
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
              />
            </div>

            <div className="border-t pt-3">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-700 uppercase">
                  Evidencias de Subsanación ({hallazgoActivo.evidencias?.length || 0})
                </label>
                <label className="bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer flex items-center gap-1.5">
                  <Camera size={15} />
                  {subiendoArchivo ? 'Subiendo...' : 'Tomar Foto / Subir Soporte'}
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    capture="environment"
                    onChange={subirEvidencia}
                    disabled={subiendoArchivo}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(hallazgoActivo.evidencias || []).map((ev) => (
                  <a
                    key={ev.id}
                    href={ev.archivo_url}
                    target="_blank"
                    rel="noreferrer"
                    className="border rounded-lg p-2 text-xs flex items-center gap-2 hover:bg-slate-50 truncate"
                  >
                    <FileText size={16} className="text-emerald-600 shrink-0" />
                    <span className="truncate">{ev.nombre_archivo}</span>
                  </a>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-3 border-t">
              <button
                onClick={() => setHallazgoActivo(null)}
                className="flex-1 py-2.5 border border-slate-300 rounded-lg text-sm font-medium"
              >
                Cancelar
              </button>
              <button
                onClick={guardarSubsanacion}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold"
              >
                Guardar Gestión
              </button>
            </div>
          </div>
        </div>
      )}

      {modalNuevaVisita && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <form onSubmit={crearVisita} className="bg-white w-full max-w-md rounded-2xl p-5 space-y-3">
            <h2 className="text-lg font-bold">Registrar Informe / Visita</h2>
            <div>
              <label className="block text-xs font-semibold mb-1">Entidad</label>
              <select
                value={nuevaVisita.entidad}
                onChange={(e) => setNuevaVisita({ ...nuevaVisita, entidad: e.target.value })}
                className="w-full border rounded-lg p-2 text-sm"
              >
                <option value="Tru Risk (Interventoría)">Tru Risk (Interventoría)</option>
                <option value="Consultoría Zomac (Auditoría AEGR)">Consultoría Zomac (Auditoría AEGR)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Radicado del Oficio (Ej: INS-028-2026 / ZMC-074-2026)</label>
              <input
                required
                type="text"
                value={nuevaVisita.radicado}
                onChange={(e) => setNuevaVisita({ ...nuevaVisita, radicado: e.target.value })}
                className="w-full border rounded-lg p-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold mb-1">Fecha Visita</label>
                <input required type="date" value={nuevaVisita.fecha_visita} onChange={(e) => setNuevaVisita({ ...nuevaVisita, fecha_visita: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Fecha Informe</label>
                <input required type="date" value={nuevaVisita.fecha_informe} onChange={(e) => setNuevaVisita({ ...nuevaVisita, fecha_informe: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Fecha Límite Respuesta (15 días hábiles)</label>
              <input type="date" value={nuevaVisita.fecha_limite_respuesta} onChange={(e) => setNuevaVisita({ ...nuevaVisita, fecha_limite_respuesta: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModalNuevaVisita(false)} className="flex-1 py-2 border rounded-lg text-sm">Cancelar</button>
              <button type="submit" className="flex-1 py-2 bg-slate-800 text-white rounded-lg text-sm font-semibold">Guardar Visita</button>
            </div>
          </form>
        </div>
      )}

      {modalNuevoHallazgo && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <form onSubmit={crearHallazgo} className="bg-white w-full max-w-lg rounded-2xl p-5 space-y-3 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold">Registrar Hallazgo</h2>
            <div>
              <label className="block text-xs font-semibold mb-1">Visita / Informe Asociado</label>
              <select
                required
                value={nuevoHallazgo.visita_id}
                onChange={(e) => setNuevoHallazgo({ ...nuevoHallazgo, visita_id: e.target.value })}
                className="w-full border rounded-lg p-2 text-sm"
              >
                {visitas.map(v => (
                  <option key={v.id} value={v.id}>{v.radicado} - {v.entidad}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold mb-1">Componente</label>
                <select
                  value={nuevoHallazgo.componente}
                  onChange={(e) => setNuevoHallazgo({ ...nuevoHallazgo, componente: e.target.value })}
                  className="w-full border rounded-lg p-2 text-sm"
                >
                  <option>Disposición Final</option>
                  <option>Recolección</option>
                  <option>Barrido</option>
                  <option>Corte de Césped</option>
                  <option>Parque Automotor</option>
                  <option>SG-SST</option>
                  <option>PQR / Comercial</option>
                  <option>Documental (PEC/PPSA/CCU)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Semáforo / Nivel</label>
                <select
                  value={nuevoHallazgo.nivel_cumplimiento}
                  onChange={(e) => setNuevoHallazgo({ ...nuevoHallazgo, nivel_cumplimiento: e.target.value })}
                  className="w-full border rounded-lg p-2 text-sm"
                >
                  <option value="No Cumple (Rojo)">No Cumple (Rojo)</option>
                  <option value="Cumplimiento Parcial / Recomendación (Amarillo)">Parcial / Recomendación (Amarillo)</option>
                  <option value="Cumple (Verde)">Cumple (Verde)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Aspecto Evaluado</label>
              <input required type="text" placeholder="Ej: Cobertura diaria, Uso de EPP, Valla informativa" value={nuevoHallazgo.aspecto_evaluado} onChange={(e) => setNuevoHallazgo({ ...nuevoHallazgo, aspecto_evaluado: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Soporte Normativo</label>
              <input type="text" placeholder="Ej: Decreto 2981 de 2013 Art. 69 / Decreto 1784 de 2017" value={nuevoHallazgo.soporte_normativo} onChange={(e) => setNuevoHallazgo({ ...nuevoHallazgo, soporte_normativo: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Descripción del Hallazgo</label>
              <textarea required rows={3} value={nuevoHallazgo.descripcion_hallazgo} onChange={(e) => setNuevoHallazgo({ ...nuevoHallazgo, descripcion_hallazgo: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Área Responsable</label>
              <input type="text" value={nuevoHallazgo.responsable_area} onChange={(e) => setNuevoHallazgo({ ...nuevoHallazgo, responsable_area: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModalNuevoHallazgo(false)} className="flex-1 py-2 border rounded-lg text-sm">Cancelar</button>
              <button type="submit" className="flex-1 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold">Guardar Hallazgo</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
