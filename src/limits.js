const minute = 60_000;

const defaults = Object.freeze({
  requestsPerIp: 60,
  newRunsPerIp: 10,
  assessmentsPerIp: 8,
  assessmentsPerSession: 5,
  transcriptionsPerSession: 4,
  assessmentsGlobal: 18,
});

export function createLimits(overrides = {}, clock = Date.now) {
  const caps = { ...defaults, ...overrides };
  const buckets = new Map();
  let sweepAt = 0;

  function allow(limits) {
    const now = clock();
    if (now >= sweepAt) {
      for (const [key, entry] of buckets) {
        if (entry.endsAt <= now) buckets.delete(key);
      }
      sweepAt = now + minute;
    }

    const active = limits.map(([key, cap]) => {
      const current = buckets.get(key);
      return { key, cap, bucket: current?.endsAt > now ? current : { count: 0, endsAt: now + minute } };
    });
    const full = active.filter(({ cap, bucket }) => bucket.count >= cap);
    if (full.length) return Math.max(1, ...full.map(({ bucket }) => Math.ceil((bucket.endsAt - now) / 1000)));
    if (buckets.size >= 2_000 && active.some(({ key }) => !buckets.has(key))) return 60;
    for (const { key, bucket } of active) {
      bucket.count++;
      buckets.set(key, bucket);
    }
    return 0;
  }

  return {
    request: (ip) => allow([['request/' + ip, caps.requestsPerIp]]),
    newRun: (ip) => allow([['new-run/' + ip, caps.newRunsPerIp]]),
    assessment: (ip, session) => allow([
      ['assessment/ip/' + ip, caps.assessmentsPerIp],
      ['assessment/session/' + session, caps.assessmentsPerSession],
      ['assessment/global', caps.assessmentsGlobal],
    ]),
    transcription: (ip, session) => allow([
      ['assessment/ip/' + ip, caps.assessmentsPerIp],
      ['transcription/session/' + session, caps.transcriptionsPerSession],
      ['assessment/global', caps.assessmentsGlobal],
    ]),
  };
}
