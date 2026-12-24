import type { Metadata, Viewport } from "next";
import { B612, Saira_Extra_Condensed } from "next/font/google";
import "./globals.css";

// B612 was drawn for reading cockpit screens. Saira is tall and squared, like numbers painted on a runway.
const b612 = B612({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-b612" });
const saira = Saira_Extra_Condensed({ subsets: ["latin", "latin-ext"], weight: ["600", "700"], variable: "--font-saira" });

export const metadata: Metadata = {
  title: { default: "Rotorlog: flight logbook for drone teams", template: "%s | Rotorlog" },
  description:
    "Do the preflight check, log the flight, and see which drone is ready, due for a service or grounded.",
};

export const viewport: Viewport = { themeColor: "#2c3035" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${b612.variable} ${saira.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
