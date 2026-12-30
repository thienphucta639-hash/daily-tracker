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
  icons: { icon: "/app-icon-512.png", apple: "/app-icon-180.png" },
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
      var urls=['/'];
      document.querySelectorAll('script[src]').forEach(function(s){try{var u=new URL(s.src,location.href);if(u.origin===location.origin)urls.push(u.pathname)}catch(e){}});
      document.querySelectorAll('link[href]').forEach(function(l){try{var u=new URL(l.href,location.href);if(u.origin===location.origin||/gstatic|googleapis/.test(u.hostname))urls.push(u.href)}catch(e){}});
      try{performance.getEntriesByType('resource').forEach(function(r){try{var u=new URL(r.name);if(u.origin===location.origin||/gstatic|googleapis/.test(u.hostname))urls.push(r.name)}catch(e){}})}catch(e){}
      urls=urls.filter(function(v,i,a){return a.indexOf(v)===i});
      if(navigator.serviceWorker.controller){navigator.serviceWorker.controller.postMessage({type:'WARM',urls:urls})}
      else{caches.open('jay-tracker-v3').then(function(c){Promise.all(urls.slice(0,120).map(function(u){return c.add(u).catch(function(){})}))}).catch(function(){})}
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
