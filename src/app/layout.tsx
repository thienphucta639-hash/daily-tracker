import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Script from "next/script";
import { Space_Grotesk } from "next/font/google";
import "./globals.css";

const font = Space_Grotesk({
  weight: ["400", "500", "600", "700"],
  subsets: ["vietnamese", "latin"],
  variable: "--ff",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Jay Tracker",
  description: "daily activity tracker by Jay",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Jay Tracker" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0a0a0a",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" className={font.variable}>
      <body>
        {children}
        <Script id="sw-register" strategy="afterInteractive">
          {`
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('/sw.js').then(function(reg){
    function warm(){
      var urls=[];
      document.querySelectorAll('script[src]').forEach(function(s){var u=new URL(s.src,location.href);if(u.origin===location.origin)urls.push(u.pathname)});
      document.querySelectorAll('link[href]').forEach(function(l){var u=new URL(l.href,location.href);if(u.origin===location.origin||/gstatic|googleapis/.test(u.hostname))urls.push(u.href)});
      if(navigator.serviceWorker.controller){navigator.serviceWorker.controller.postMessage({type:'WARM',urls:urls})}
      else{caches.open('jay-tracker-v2').then(function(c){Promise.all(urls.slice(0,80).map(function(u){return c.add(u).catch(function(){})}))}).catch(function(){})}
    }
    window.addEventListener('load',function(){setTimeout(warm,300)});
    if(document.readyState==='complete')setTimeout(warm,300);
  }).catch(function(){});
}
`}
        </Script>
      </body>
    </html>
  );
}
