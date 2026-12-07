import { createClient } from '@supabase/supabase-js';
import { createR2MediaClient, r2MediaKey } from '../../toeic-tests/server/r2Media.ts';
import { alignTranscript } from './alignment.ts';

interface DictationCandidate {
  id: string;
  version: number;
  transcript: string;
  audioPath: string;
  testId: string;
}

export async function prepareDictation(testId: string | null, target: number, allowAi: boolean) {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('DICTATION_NOT_CONFIGURED');
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  // Without an AI grant, never lease pending candidates for Whisper alignment —
  // just report how much already-aligned content exists (play normal audio only).
  if (!allowAi) {
    const { data: readyOnly, error: readyError } = await admin.rpc('game_dictation_alignment_ready', { p_test: testId });
    if (readyError) throw new Error('DICTATION_QUEUE_UNAVAILABLE');
    return { ready: Number(readyOnly), processed: 0 };
  }

  const { data, error } = await admin.rpc('game_dictation_alignment_work', { p_test: testId, p_target: target });
  if (error) throw new Error('DICTATION_QUEUE_UNAVAILABLE');
  const work = data as { ready: number; candidates: DictationCandidate[] };
  if (work.candidates.length && !process.env.GROQ_API_KEY) throw new Error('DICTATION_NOT_CONFIGURED');
  let approved = 0;
  const media = work.candidates.length ? createR2MediaClient() : null;

  // Sentences from the same passage share one audio file. Group leased candidates by
  // (testId, audioPath) so a batch never downloads or transcribes the same clip twice —
  // without this, two leased sentences from one passage would each miss the audio cache
  // concurrently and duplicate the paid Groq call.
  const groups = new Map<string, DictationCandidate[]>();
  for (const candidate of work.candidates) {
    const groupKey = `${candidate.testId}:${candidate.audioPath}`;
    const bucket = groups.get(groupKey);
    if (bucket) bucket.push(candidate);
    else groups.set(groupKey, [candidate]);
  }

  await Promise.all([...groups.values()].map(async (group) => {
    const primary = group[0]!;
    try {
      const { data: test, error: testError } = await admin.from('toeic_tests').select('media_folder,status,source')
        .eq('id', primary.testId).single();
      if (testError || test?.status !== 'published' || test.source !== 'ETS') throw new Error('SOURCE_UNAVAILABLE');
      const signed = await media!.sign(r2MediaKey(test.media_folder, primary.audioPath), 120);
      const audio = await fetch(signed, { signal: AbortSignal.timeout(15000) });
      if (!audio.ok || Number(audio.headers.get('content-length') ?? 0) > 8_000_000) throw new Error('AUDIO_UNAVAILABLE');
      const bytes = await audio.arrayBuffer();
      if (!bytes.byteLength || bytes.byteLength > 8_000_000) throw new Error('AUDIO_TOO_LARGE');
      const etag = audio.headers.get('etag');
      const { data: cached, error: cacheError } = etag ? await admin.rpc('game_dictation_audio_cache', {
        p_path: primary.audioPath, p_etag: etag,
      }) : { data: null, error: null };
      if (cacheError) throw new Error('ALIGNMENT_CACHE_UNAVAILABLE');
      let recognition: unknown = cached;
      if (!recognition) {
        const form = new FormData();
        form.append('file', new Blob([bytes], { type: 'audio/mpeg' }), 'ets.mp3');
        form.append('language', 'en');
        form.append('response_format', 'verbose_json');
        form.append('timestamp_granularities[]', 'word');
        let response: Response | undefined;
        for (const model of ['whisper-large-v3-turbo', 'whisper-large-v3']) {
          form.set('model', model);
          response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
            method: 'POST', headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` }, body: form,
            signal: AbortSignal.timeout(15000),
          });
          if (response.status !== 429) break;
        }
        if (!response) throw new Error('TRANSCRIPTION_UNAVAILABLE');
        if (!response.ok) throw new Error(response.status === 429 ? 'DICTATION_RATE_LIMITED' : 'TRANSCRIPTION_UNAVAILABLE');
        const result = await response.json();
        recognition = { words: result.words, duration: result.duration };
        if (etag) {
          const { error: storeError } = await admin.rpc('game_dictation_audio_cache', {
            p_path: primary.audioPath, p_etag: etag, p_recognition: recognition,
          });
          if (storeError) throw new Error('ALIGNMENT_CACHE_SAVE_FAILED');
        }
      }
      const { data: related, error: relatedError } = await admin.rpc('game_dictation_alignment_related', { p_item: primary.id });
      if (relatedError) throw new Error('ALIGNMENT_RELATED_UNAVAILABLE');
      const items = [...((related ?? []) as { id: string; version: number; transcript: string }[])];
      const relatedIds = new Set(items.map((item) => item.id));
      // `_related` already covers every pending sibling sharing this audio+test, but also
      // include this group's own leased candidates in case one just changed version.
      for (const sibling of group) {
        if (!relatedIds.has(sibling.id)) items.push(sibling);
      }
      const aligned = [];
      for (const item of items) {
        const bounds = alignTranscript(item.transcript, recognition);
        if (!bounds && !group.some((c) => c.id === item.id)) continue;
        aligned.push({ id: item.id, version: item.version, start: bounds?.start ?? null, end: bounds?.end ?? null });
      }
      const { data: saved, error: saveError } = await admin.rpc('game_dictation_alignment_save_batch', { p_items: aligned });
      if (saveError) throw new Error('ALIGNMENT_SAVE_FAILED');
      approved += Number(saved ?? 0);
    } catch (cause) {
      await Promise.all(group.map((candidate) =>
        admin.rpc('game_dictation_alignment_finish', { p_item: candidate.id, p_version: candidate.version })));
      // Keep provider failures retryable and visible; never replace ETS text with recognition output.
      if (cause instanceof Error && cause.message === 'DICTATION_RATE_LIMITED') throw cause;
    }
  }));
  // Different recordings can contain the same sentence: count playable transcripts, not approvals.
  if (approved) {
    const { data: ready, error: countError } = await admin.rpc('game_dictation_alignment_ready', { p_test: testId });
    if (countError) throw new Error('ALIGNMENT_COUNT_UNAVAILABLE');
    return { ready: Number(ready), processed: work.candidates.length };
  }
  return { ready: work.ready, processed: work.candidates.length };
}
