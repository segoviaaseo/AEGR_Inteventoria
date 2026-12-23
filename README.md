# Segovia Aseo S.A. E.S.P. - Control de Interventoría y Auditoría

## Despliegue rápido (Sin programar)

1. **Configurar Base de Datos en Supabase:**
   - Entra a tu proyecto en Supabase (`smxjeuvnjnjorgjjnxbl`).
   - Ve al menú izquierdo **SQL Editor** -> **New query**.
   - Abre el archivo `supabase_setup.sql` incluido en este ZIP, copia todo su contenido, pégalo en Supabase y haz clic en **Run**.
   - Ve a **Authentication** -> **Users** -> **Add user** -> **Create new user** y crea los usuarios (correo y contraseña) de tu equipo.

2. **Publicar en Vercel (Celular y Computador):**
   - Crea un repositorio nuevo en GitHub (ej. `segovia-aseo-control`) y sube todos los archivos de esta carpeta descomprimida.
   - Entra a [vercel.com](https://vercel.com), haz clic en **Add New Project** e importa ese repositorio.
   - En la sección **Environment Variables** agrega:
     - `NEXT_PUBLIC_SUPABASE_URL` = `https://smxjeuvnjnjorgjjnxbl.supabase.co`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `sb_publishable_H0QDjcVERFUQH4wOUDj3ww_yJRq1wGP`
   - Haz clic en **Deploy**.
