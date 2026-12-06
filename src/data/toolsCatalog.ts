import {
  FileArchive,
  FileDown,
  FileImage,
  FilePenLine,
  Files,
  FileSpreadsheet,
  FileText,
  FileType,
  Image,
  ImagePlus,
  Minimize2,
  Paintbrush,
  type LucideIcon,
} from 'lucide-react';

export type ToolCategoryId = 'images' | 'pdf' | 'word';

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

const IMAGES_TINT =
  'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25';
const PDF_TINT =
  'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25';
const WORD_TINT =
  'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25';

export const TOOL_CATEGORIES: ToolCategoryMeta[] = [
  {
    id: 'images',
    label: 'Images',
    icon: Image,
    tintClass: IMAGES_TINT,
  },
  {
    id: 'pdf',
    label: 'PDF',
    icon: FileText,
    tintClass: PDF_TINT,
  },
  {
    id: 'word',
    label: 'Word',
    icon: FileType,
    tintClass: WORD_TINT,
  },
];

export const TOOLS_CATALOG: ToolCatalogEntry[] = [
  {
    id: 'image-to-pdf',
    category: 'images',
    title: 'Images to PDF',
    shortTitle: 'Images to PDF',
    description:
      'Combine PNG, JPG, or WEBP photos of handwritten notes into one clean, compact PDF.',
    to: '/tools/image-to-pdf',
    icon: ImagePlus,
    tintClass: IMAGES_TINT,
    tag: 'Images → PDF',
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
    id: 'photo-editor',
    category: 'images',
    title: 'Images Editor',
    shortTitle: 'Images Editor',
    description:
      'Crop borders, rotate sideways captures, adjust brightness/contrast, or apply scan filters.',
    to: '/tools/photo-editor',
    icon: Paintbrush,
    tintClass: IMAGES_TINT,
    tag: 'Crop · Rotate · Filter',
  },
  {
    id: 'pdf-to-images',
    category: 'pdf',
    title: 'PDF to Images',
    shortTitle: 'PDF to Images',
    description:
      'Render every PDF page into sharp PNG or JPG images and download individually or as a ZIP.',
    to: '/tools/pdf-to-images',
    icon: FileImage,
    tintClass: PDF_TINT,
    tag: 'PDF → PNG / JPG',
  },
  {
    id: 'merge-pdf',
    category: 'pdf',
    title: 'PDF Merger',
    shortTitle: 'PDF Merger',
    description:
      'Combine multiple PDF lecture notes or answer scripts in your exact order into one PDF.',
    to: '/tools/merge-pdf',
    icon: Files,
    tintClass: PDF_TINT,
    tag: 'Combine PDFs',
  },
  {
    id: 'pdf-compressor',
    category: 'pdf',
    title: 'PDF Compress',
    shortTitle: 'PDF Compress',
    description:
      'Shrink large PDFs while preserving vector text sharpness, selectable fonts, and clarity.',
    to: '/tools/pdf-compressor',
    icon: FileDown,
    tintClass: PDF_TINT,
    tag: 'Keep text sharp',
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
    id: 'word-to-pdf',
    category: 'word',
    title: 'Word to PDF',
    shortTitle: 'Word to PDF',
    description:
      'Convert Microsoft Word (.docx) notes, reports, and assignments into crisp vector PDFs.',
    to: '/tools/word-to-pdf',
    icon: FileType,
    tintClass: WORD_TINT,
    tag: 'DOCX → PDF',
  },
  {
    id: 'pdf-to-word',
    category: 'word',
    title: 'PDF to Word',
    shortTitle: 'PDF to Word',
    description:
      'Extract PDF headings and paragraphs into an editable Word (.docx) document in your browser.',
    to: '/tools/pdf-to-word',
    icon: FileSpreadsheet,
    tintClass: WORD_TINT,
    tag: 'PDF → DOCX',
  },
  {
    id: 'word-compressor',
    category: 'word',
    title: 'Word Compressor',
    shortTitle: 'Word Compressor',
    description:
      'Optimize embedded photos inside Word (.docx) files while keeping all text and layout lossless.',
    to: '/tools/word-compressor',
    icon: FileArchive,
    tintClass: WORD_TINT,
    tag: 'Shrink DOCX',
  },
];

export function getToolsByCategory(category: ToolCategoryId): ToolCatalogEntry[] {
  return TOOLS_CATALOG.filter((tool) => tool.category === category);
}

export function getToolCategoryLabel(category: ToolCategoryId): string {
  switch (category) {
    case 'images':
      return 'Images';
    case 'pdf':
      return 'PDF';
    case 'word':
      return 'Word';
  }
}
