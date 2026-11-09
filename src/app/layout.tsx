import type { Metadata, Viewport } from "next";
import { Bebas_Neue, DM_Sans } from "next/font/google";
import "./globals.css";

const bebas = Bebas_Neue({ variable: "--font-bebas", subsets: ["latin"], weight: "400" });
const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"] });

// iPhone launch screens (made by scripts/generate-app-icons.mjs): [pixel w, pixel h, CSS w, CSS h, pixel ratio]
const SPLASHES = [
  [1320, 2868, 440, 956, 3],
  [1206, 2622, 402, 874, 3],
  [1290, 2796, 430, 932, 3],
  [1179, 2556, 393, 852, 3],
  [1284, 2778, 428, 926, 3],
  [1170, 2532, 390, 844, 3],
  [1125, 2436, 375, 812, 3],
  [828, 1792, 414, 896, 2],
  [750, 1334, 375, 667, 2],
] as const;

export const metadata: Metadata = {
  title: "Episode Club",
  description: "A midnight-screening club for TV shows, with friends.",
  applicationName: "Episode Club",
  // Added to the iPhone home screen, it opens full screen with a dark, see-through status bar.
  appleWebApp: {
    capable: true,
    title: "Episode Club",
    statusBarStyle: "black-translucent",
    startupImage: SPLASHES.map(([w, h, cw, ch, dpr]) => ({
      url: `/splash/splash-${w}x${h}.png`,
      media: `(device-width: ${cw}px) and (device-height: ${ch}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)`,
    })),
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0d0b0a",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${bebas.variable} ${dmSans.variable} min-h-dvh font-sans antialiased`} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
