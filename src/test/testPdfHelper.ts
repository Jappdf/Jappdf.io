/**
 * Builds a minimal valid multi-page PDF-1.4 byte array for unit tests only.
 */
export function buildTestPdfBytes(pagesText: string[]): Uint8Array {
  const objects: string[] = [];

  // 1: Catalog, 2: Pages
  const pageObjNumbers: number[] = [];
  let nextObj = 3;
  const hasAnyText = pagesText.some((t) => t.trim().length > 0);
  const fontObjNum = hasAnyText ? nextObj++ : null;

  for (let i = 0; i < pagesText.length; i++) {
    const pageObj = nextObj++;
    const contentObj = nextObj++;
    pageObjNumbers.push(pageObj);

    const text = pagesText[i].replace(/([()\\])/g, '\\$1');
    const streamContent = text
      ? `BT /F1 14 Tf 72 720 Td (${text}) Tj ET`
      : 'q 0 0 100 100 re f Q';

    const resources = fontObjNum
      ? `<< /Font << /F1 ${fontObjNum} 0 R >> >>`
      : `<< >>`;

    objects.push(
      `${pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources ${resources} /Contents ${contentObj} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObj} 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`
    );
  }

  const kids = pageObjNumbers.map((n) => `${n} 0 R`).join(' ');
  const catalogObj = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  const pagesObj = `2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pageObjNumbers.length} >>\nendobj\n`;
  const fontObj = fontObjNum
    ? `${fontObjNum} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`
    : '';

  const header = '%PDF-1.4\n';
  const orderedObjects = [catalogObj, pagesObj, ...(fontObj ? [fontObj] : []), ...objects];

  const offsets: number[] = [0];
  let body = '';
  for (const obj of orderedObjects) {
    offsets.push(header.length + body.length);
    body += obj;
  }

  const xrefOffset = header.length + body.length;
  const totalObjs = orderedObjects.length + 1;
  let xref = `xref\n0 ${totalObjs}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return new TextEncoder().encode(header + body + xref + trailer);
}
