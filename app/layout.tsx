import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
const geistSans=Geist({variable:"--font-geist-sans",subsets:["latin"],display:"swap"});
const geistMono=Geist_Mono({variable:"--font-geist-mono",subsets:["latin"],display:"swap"});
export const metadata:Metadata={title:{default:"Nestora — A calmer way to manage every property",template:"%s | Nestora"},description:"Bring your rental properties, tenants, rent, agreements, and everyday operations together in one clear workspace.",applicationName:"Nestora",keywords:["rental property management","landlord software India","tenant management","rent tracking"],icons:{icon:"/nestora-mark.svg"},openGraph:{title:"Nestora — A calmer way to manage every property",description:"One clear workspace for rental properties, tenants, rent, agreements, and everyday operations.",siteName:"Nestora",type:"website"}};
export default function RootLayout({children}:LayoutProps<"/">){return <html lang="en" className={geistSans.variable+" "+geistMono.variable+" h-full antialiased"}><body className="min-h-full">{children}</body></html>}
