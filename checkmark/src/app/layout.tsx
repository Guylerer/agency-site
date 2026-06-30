import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Checkmark — Task & Checklist Management',
  description: 'Hierarchical task and checklist management platform for businesses of all sizes.',
  manifest: '/manifest.json',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#0A0A0C',
}

const themeScript = `(function(){
  try{
    var t=localStorage.getItem('theme')||'dark';
    var m=t==='system'?(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):t;
    document.documentElement.setAttribute('data-theme',m);
    if(t==='custom'){
      var raw=localStorage.getItem('custom-theme');
      if(raw){
        var ct=JSON.parse(raw);
        var keys=['--color-canvas','--color-surface','--color-elevated','--color-accent','--color-accent-hover','--color-ink','--color-muted','--color-faint','--color-line','--color-danger','--color-success','--color-warning'];
        keys.forEach(function(k){if(ct[k])document.documentElement.style.setProperty(k,ct[k]);});
        if(ct.density)document.documentElement.setAttribute('data-density',ct.density);
        if(ct.radius)document.documentElement.setAttribute('data-radius',ct.radius);
      }
    }
  }catch(e){}
})()`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="h-full overflow-hidden antialiased">{children}</body>
    </html>
  )
}
