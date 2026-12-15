import "./globals.css";
import Providers from "./provider";
import { IBM_Plex_Sans } from "next/font/google";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata = {
  title: "Crowd Management Dashboard",
  description: "Live crowd analytics and visitor entry management dashboard.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={ibmPlexSans.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}