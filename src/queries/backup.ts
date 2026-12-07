import { useMutation } from '@tanstack/react-query';

import { backupFileName, buildBackupCsv, buildBackupJson } from '@/domain/backup';
import { today } from '@/lib/date';
import { fetchBackupData } from '@/repositories/backup';

export type BackupFormat = 'json' | 'csv';

export type BackupFile = { name: string; text: string; mimeType: string };

/** 내보낼 파일 만들기 — 매번 서버에서 새로 받음 (캐시된 목록은 일부 필드만 있어서) */
async function buildBackupFile(format: BackupFormat): Promise<BackupFile> {
  const data = await fetchBackupData();
  const name = backupFileName(today(), format);
  if (format === 'csv') return { name, text: buildBackupCsv(data), mimeType: 'text/csv' };
  return {
    name,
    text: JSON.stringify(buildBackupJson(data, new Date().toISOString()), null, 2),
    mimeType: 'application/json',
  };
}

/** 백업 · 내보내기 — 파일을 만들고 save(이름·내용)로 넘김 (iOS 공유 시트 / 웹 다운로드) */
export function useExportBackup(save: (file: BackupFile) => Promise<boolean>) {
  return useMutation({
    mutationFn: async (format: BackupFormat) => save(await buildBackupFile(format)),
  });
}
