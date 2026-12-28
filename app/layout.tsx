import type { Metadata } from 'next';
import '@fontsource-variable/commissioner';
import './globals.css';
import './sidebar.css';
import { Shell } from '@/components/shell';
export const metadata: Metadata = { title: 'Fittings & Flange Plant', robots: 'noindex' };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="en"><body><Shell>{children}</Shell></body></html>; }
