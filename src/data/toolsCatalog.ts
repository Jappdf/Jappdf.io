import {
  FileDown,
  FilePenLine,
  Files,
  FileText,
  Image,
  ImagePlus,
  Minimize2,
  Paintbrush,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react';

export type ToolCategoryId = 'images' | 'pdf';

export interface ToolCategoryMeta {
  id: ToolCategoryId;
  label: string;
  icon: LucideIcon;
  tintClass: string;
}

export interface ToolCatalogEntry {
  id: string;
  category: ToolCategoryId;
  title: string;
  shortTitle: string;
  description: string;
  to: string;
  icon: LucideIcon;
  tintClass: string;
  tag: string;
}

export const TOOL_CATEGORIES: ToolCategoryMeta[] = [
  {
    id: 'images',
    label: 'Images',
    icon: Image,
    tintClass:
      'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
  },
  {
    id: 'pdf',
    label: 'PDF',
    icon: FileText,
    tintClass:
      'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25',
  },
];

const IMAGES_TINT =
  'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25';
const PDF_TINT =
  'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25';

export const TOOLS_CATALOG: ToolCatalogEntry[] = [
  {
    id: 'photo-editor',
    category: 'images',
    title: 'Photo Editor',
    shortTitle: 'Photo Editor',
    description:
      'Crop borders, rotate, adjust brightness/contrast, or apply crisp document scan enhancement.',
    to: '/tools/photo-editor',
    icon: Paintbrush,
    tintClass: IMAGES_TINT,
    tag: 'Crop · Rotate · Scan filter',
  },
  {
    id: 'image-compressor',
    category: 'images',
    title: 'Image Compressor',
    shortTitle: 'Image Compressor',
    description:
      'Reduce JPG, PNG, or WEBP file sizes before uploading notes or assignment photos.',
    to: '/tools/image-compressor',
    icon: Minimize2,
    tintClass: IMAGES_TINT,
    tag: 'Smaller photos',
  },
  {
    id: 'image-converter',
    category: 'images',
    title: 'Image Converter',
    shortTitle: 'Image Converter',
    description:
      'Convert single or batch images between PNG, JPG, and WEBP right inside your browser.',
    to: '/tools/image-converter',
    icon: RefreshCw,
    tintClass: IMAGES_TINT,
    tag: 'PNG · JPG · WEBP',
  },
  {
    id: 'merge-pdf',
    category: 'pdf',
    title: 'Merge PDF',
    shortTitle: 'Merge PDF',
    description:
      'Combine multiple PDF lecture notes or answer scripts in your chosen order into one PDF.',
    to: '/tools/merge-pdf',
    icon: Files,
    tintClass: PDF_TINT,
    tag: 'Combine PDFs',
  },
  {
    id: 'pdf-editor',
    category: 'pdf',
    title: 'PDF Editor',
    shortTitle: 'PDF Editor',
    description:
      'Preview pages, rotate sideways scans, remove extra pages, reorder sheets, and export cleanly.',
    to: '/tools/pdf-editor',
    icon: FilePenLine,
    tintClass: PDF_TINT,
    tag: 'Rotate · Reorder · Delete',
  },
  {
    id: 'pdf-compressor',
    category: 'pdf',
    title: 'Compress PDF',
    shortTitle: 'Compress PDF',
    description:
      'Shrink large PDFs while preserving vector text sharpness, selectable fonts, and clarity.',
    to: '/tools/pdf-compressor',
    icon: FileDown,
    tintClass: PDF_TINT,
    tag: 'Keep text sharp',
  },
  {
    id: 'image-to-pdf',
    category: 'pdf',
    title: 'Image to PDF & Compressor',
    shortTitle: 'Image to PDF',
    description:
      'Combine PNG, JPG, or WEBP photos of handwritten notes into one clean, compressed PDF.',
    to: '/tools/image-to-pdf',
    icon: ImagePlus,
    tintClass: PDF_TINT,
    tag: 'Images → PDF',
  },
];

export function getToolsByCategory(category: ToolCategoryId): ToolCatalogEntry[] {
  return TOOLS_CATALOG.filter((tool) => tool.category === category);
}

export function getToolCategoryLabel(category: ToolCategoryId): string {
  return category === 'images' ? 'Images' : 'PDF';
}
