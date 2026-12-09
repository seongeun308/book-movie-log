// 구간별 소요 시간 — `Server-Timing` 응답 헤더와 로그 한 줄로 남김 (검색 속도 점검용, 늘 켜 둬도 가벼움).
// 병렬 구간은 각자 걸린 시간을 따로 적으므로 합이 total 보다 클 수 있음.

export class Timings {
  private readonly start = performance.now();
  private readonly spans: [string, number][] = [];
  private readonly notes: Record<string, string | number | boolean> = {};

  /** fn 이 끝날 때까지(성공·실패 모두) 걸린 시간을 name 으로 기록 */
  async time<T>(name: string, fn: () => Promise<T>): Promise<T> {
    const t = performance.now();
    try {
      return await fn();
    } finally {
      this.spans.push([name, performance.now() - t]);
    }
  }

  /** 로그에만 붙일 값 (캐시 적중 여부 · 결과 수 등) */
  note(key: string, value: string | number | boolean) {
    this.notes[key] = value;
  }

  private all(): [string, number][] {
    return [...this.spans, ['total', performance.now() - this.start]];
  }

  /** `Server-Timing` 헤더 값 — "tmdb;dur=312.4, kakao;dur=120.0, total;dur=640.2" */
  header(): string {
    return this.all()
      .map(([name, ms]) => `${name};dur=${ms.toFixed(1)}`)
      .join(', ');
  }

  /** 로그 한 줄 — "search timing tmdb=312 kakao=120 total=640 cache=miss" */
  log(label: string) {
    const parts = this.all().map(([name, ms]) => `${name}=${Math.round(ms)}`);
    for (const [k, v] of Object.entries(this.notes)) parts.push(`${k}=${v}`);
    console.log(`${label} timing ${parts.join(' ')}`);
  }
}
