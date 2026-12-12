import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "cyrillic-ext"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

export const metadata = {
  title: "EduSwap — Maktab Ichki Skill-Swap va Bilim Almashish Platformasi",
  description:
    "Maktab va kollej o'quvchilari uchun o'zaro bilim almashish, mentorlik va reyting platformasi.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="uz" className="dark" suppressHydrationWarning>
      <body
        className={`${jakarta.className} min-h-screen bg-[#f8fafc] text-slate-900 dark:bg-[#09090b] dark:text-zinc-100 antialiased transition-colors duration-300 selection:bg-emerald-500/30 selection:text-emerald-700 dark:selection:text-emerald-200`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
