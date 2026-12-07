import { showActions } from '@/lib/actionSheet';
import { showSaveError } from '@/lib/saveError';
import { saveTextFile } from '@/lib/saveFile';
import { useExportBackup, type BackupFormat } from '@/queries/backup';

export const FORMAT_LABEL: Record<BackupFormat, string> = {
  json: 'JSON (전체 백업)',
  csv: 'CSV (기록 표)',
};

export const FORMAT_DESC: Record<BackupFormat, string> = {
  json: '기록 · 리뷰 · 문장 카드 · 목표를 빠짐없이 한 파일로',
  csv: '회차마다 한 줄 — 엑셀 · 구글 시트에서 바로 열려요',
};

/**
 * 18 · 17 · W7 · W8 백업 · 내보내기.
 * iOS 는 파일을 만들어 공유 시트(파일에 저장 · AirDrop …), 웹은 바로 내려받기
 */
export function useBackupExport() {
  const mutation = useExportBackup((f) => saveTextFile(f.name, f.text, f.mimeType));
  const run = (format: BackupFormat) => {
    mutation.mutate(format, {
      onError: (e) => showSaveError(e, { what: '백업', retry: () => run(format) }),
    });
  };
  /** 형식 고르기 (iOS 액션 시트) */
  const choose = () =>
    showActions('백업 · 내보내기', [
      { label: FORMAT_LABEL.json, onPress: () => run('json') },
      { label: FORMAT_LABEL.csv, onPress: () => run('csv') },
    ]);
  return { run, choose, pending: mutation.isPending, pendingFormat: mutation.variables };
}
