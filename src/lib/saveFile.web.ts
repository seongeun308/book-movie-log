/**
 * 웹 — Blob 을 만들어 바로 내려받기 (<a download>). 브라우저 다운로드 폴더에 저장됨
 */
export async function saveTextFile(name: string, text: string, mimeType: string): Promise<boolean> {
  const blob = new Blob([text], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    // 클릭 직후 바로 해제하면 일부 브라우저에서 내려받기가 끊김
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return true;
}
