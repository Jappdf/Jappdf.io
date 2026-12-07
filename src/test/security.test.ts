import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MAX_PDF_SIZE_BYTES, readAndPreparePdfFile, slugify, validatePdfFile } from '../lib/format';

function collectFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'test') continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...collectFiles(full));
    } else if (/\.(ts|tsx|js|jsx|html)$/.test(entry)) {
      results.push(full);
    }
  }
  return results;
}

describe('Security Verification', () => {
  it('never references service-role keys or hardcoded credentials in frontend source', () => {
    const srcFiles = collectFiles(join(process.cwd(), 'src'));
    for (const file of srcFiles) {
      const content = readFileSync(file, 'utf8');
      expect(content).not.toMatch(/SUPABASE_SERVICE_ROLE_KEY/i);
      expect(content).not.toMatch(/service_role/i);
    }
  });

  it('enforces RLS, private bucket, append-only logs, and published PDF check in migrations', () => {
    const schemaSql = readFileSync(
      join(process.cwd(), 'supabase/migrations/202612050001_initial_schema.sql'),
      'utf8'
    );
    const storageSql = readFileSync(
      join(process.cwd(), 'supabase/migrations/202612050002_storage_policies.sql'),
      'utf8'
    );

    expect(schemaSql).toContain('alter table public.profiles enable row level security');
    expect(schemaSql).toContain('alter table public.admin_roles enable row level security');
    expect(schemaSql).toContain('alter table public.subjects enable row level security');
    expect(schemaSql).toContain('alter table public.materials enable row level security');
    expect(schemaSql).toContain('alter table public.admin_invitations enable row level security');
    expect(schemaSql).toContain('alter table public.activity_logs enable row level security');
    expect(schemaSql).toContain('chk_published_requires_pdf');
    expect(schemaSql).toContain('revoke update, delete on public.activity_logs from anon, authenticated');
    expect(schemaSql).toContain('block_activity_log_mutation');

    expect(storageSql).toContain('public = false');
    expect(storageSql).toContain("bucket_id = 'materials'");
    expect(storageSql).toContain('public.is_active_admin()');
  });

  it('validates PDF magic bytes, extension, MIME type, and max size', async () => {
    const validFile = new File(['%PDF-1.7\n1 0 obj\n<<>>\nendobj'], 'notes.pdf', {
      type: 'application/pdf',
    });
    expect(await validatePdfFile(validFile)).toEqual({ valid: true });

    const spoofedFile = new File(['<html>not a pdf</html>'], 'fake.pdf', {
      type: 'application/pdf',
    });
    const spoofRes = await validatePdfFile(spoofedFile);
    expect(spoofRes.valid).toBe(false);

    const wrongExt = new File(['%PDF-1.7'], 'notes.txt', { type: 'text/plain' });
    const extRes = await validatePdfFile(wrongExt);
    expect(extRes.valid).toBe(false);

    const emptyFile = new File([], 'empty.pdf', { type: 'application/pdf' });
    const emptyRes = await validatePdfFile(emptyFile);
    expect(emptyRes.valid).toBe(false);

    const oversized = new File(['%PDF-1.7'], 'big.pdf', { type: 'application/pdf' });
    Object.defineProperty(oversized, 'size', { value: MAX_PDF_SIZE_BYTES + 1 });
    const bigRes = await validatePdfFile(oversized);
    expect(bigRes.valid).toBe(false);

    // Mobile Android/iOS document pickers frequently supply application/octet-stream or extensionless content names
    const mobileOctet = new File(['%PDF-1.7\n1 0 obj\n<<>>\nendobj'], 'mobile_notes.pdf', {
      type: 'application/octet-stream',
    });
    expect(await validatePdfFile(mobileOctet)).toEqual({ valid: true });

    const mobileExtensionless = new File(['%PDF-1.7\n1 0 obj\n<<>>\nendobj'], '100004821', {
      type: 'application/octet-stream',
    });
    expect(await validatePdfFile(mobileExtensionless)).toEqual({ valid: true });

    const wrongMime = new File(['%PDF-1.7\n1 0 obj\n<<>>\nendobj'], 'notes.pdf', {
      type: 'text/plain',
    });
    expect((await validatePdfFile(wrongMime)).valid).toBe(false);

    // Prepare mobile file clones into clean memory-backed application/pdf File & trims leading BOM
    const bomPdfBytes = new Uint8Array([
      0xef, 0xbb, 0xbf, 0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37,
    ]);
    const mobileBomFile = new File([bomPdfBytes], 'whatsapp_doc', {
      type: 'application/octet-stream',
    });
    const prepared = await readAndPreparePdfFile(mobileBomFile);
    expect(prepared.valid).toBe(true);
    expect(prepared.file?.name).toBe('whatsapp_doc.pdf');
    expect(prepared.file?.type).toBe('application/pdf');
    const preparedHeader = new Uint8Array(await prepared.file!.slice(0, 5).arrayBuffer());
    expect(String.fromCharCode(...preparedHeader)).toBe('%PDF-');
  });

  it('generates clean URL-safe slugs', () => {
    expect(slugify('Data Structures & Algorithms 101!')).toBe('data-structures-algorithms-101');
  });

  it('enforces backend permission checks and verification gates in all Edge Functions', () => {
    const getPdfUrl = readFileSync(
      join(process.cwd(), 'supabase/functions/get-pdf-url/index.ts'),
      'utf8'
    );
    const adminMaterials = readFileSync(
      join(process.cwd(), 'supabase/functions/admin-materials/index.ts'),
      'utf8'
    );
    const adminInvite = readFileSync(
      join(process.cwd(), 'supabase/functions/admin-invite/index.ts'),
      'utf8'
    );
    const adminManage = readFileSync(
      join(process.cwd(), 'supabase/functions/admin-manage/index.ts'),
      'utf8'
    );
    const acceptInvite = readFileSync(
      join(process.cwd(), 'supabase/functions/accept-invite/index.ts'),
      'utf8'
    );

    // get-pdf-url checks published status, not deleted, active subject, file_path, and storage presence
    expect(getPdfUrl).toContain("material.status !== 'published'");
    expect(getPdfUrl).toContain('material.deleted_at !== null');
    expect(getPdfUrl).toContain('subjectObj.is_active !== true');
    expect(getPdfUrl).toContain('tryGetActiveAdmin(req, serviceClient)');
    expect(getPdfUrl).toContain('createSignedUrl(filePath, SIGNED_URL_EXPIRY_SECONDS');

    // admin-materials verifies active admin, %PDF- magic bytes, and preserves old file on failure
    expect(adminMaterials).toContain("requireAdmin(req, serviceClient, ['OWNER', 'ADMIN'])");
    expect(adminMaterials).toContain("header !== '%PDF-'");
    expect(adminMaterials).toContain('Remove old file ONLY AFTER DB update succeeds');

    // OWNER-only enforcement for admin-invite & admin-manage; ADMIN-only assignment in accept-invite
    expect(adminInvite).toContain("requireAdmin(req, serviceClient, ['OWNER'])");
    expect(adminManage).toContain("requireAdmin(req, serviceClient, ['OWNER'])");
    expect(acceptInvite).toContain("role: 'ADMIN'");
    expect(acceptInvite).not.toContain("role: 'OWNER'");
  });
});
