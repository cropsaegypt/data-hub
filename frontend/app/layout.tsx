import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Cropsa Data Center | مركز بيانات كروبسا السحابي',
  description: 'مركز بيانات كروبسا للأرشفة السحابية والنسخ الاحتياطي ومزامنة Google Drive ومشاريع Antigravity مدعوم بالذكاء الاصطناعي Gemini',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body style={{ fontFamily: "'Cairo', 'Segoe UI', sans-serif" }} className="min-h-screen bg-[#F8FAFC] text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
