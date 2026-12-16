import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "AguaMarina · Caja de feria",
  description: "Registro de ventas en ferias de AguaMarina",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // En la tablet, un pellizco accidental no debe hacer zoom a la caja.
  maximumScale: 1,
  themeColor: "#3bb8bb",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-NI" className={`${montserrat.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
