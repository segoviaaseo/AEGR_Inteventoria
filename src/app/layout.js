import './globals.css';

export const metadata = {
  title: 'Segovia Aseo S.A. E.S.P. - Control Interventoría y Auditoría',
  description: 'Gestión de visitas, hallazgos y planes de mejoramiento - Tru Risk y Consultoría Zomac',
  viewport: 'width=device-width, initial-scale=1, maximum-scale=1',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body className="bg-slate-50 antialiased">{children}</body>
    </html>
  );
}
