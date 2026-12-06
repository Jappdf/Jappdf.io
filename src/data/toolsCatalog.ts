import { FileDown, ImagePlus, type LucideIcon } from 'lucide-react';

export interface ToolCatalogEntry {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  to: string;
  icon: LucideIcon;
  tintClass: string;
  tag: string;
}

export const TOOLS_CATALOG: ToolCatalogEntry[] = [
  {
    id: 'image-to-pdf',
    title: 'Image to PDF & Compressor',
    shortTitle: 'Image to PDF',
    description:
      'Combine PNG, JPG, or WEBP photos of handwritten notes into one clean, compressed PDF.',
    to: '/tools/image-to-pdf',
    icon: ImagePlus,
    tintClass: 'bg-accent-soft text-accent border-accent/20',
    tag: 'Images → PDF',
  },
  {
    id: 'pdf-compressor',
    title: 'PDF Size Compressor',
    shortTitle: 'PDF Compressor',
    description:
      'Shrink large scanned PDFs directly in your browser so notes upload and share faster.',
    to: '/tools/pdf-compressor',
    icon: FileDown,
    tintClass: 'bg-ice-soft text-ice-text border-ice-text/20',
    tag: 'Reduce size',
  },
];
