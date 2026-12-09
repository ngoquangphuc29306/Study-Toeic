'use client';
import { useLearningRollout } from './LearningRollout';
import { SessionResult } from './SessionResult';
import { useLearningSessionResult } from '../hooks/useLearningSessionResult';
import type { LearningSessionKind } from '../types';

type Props = { kind: LearningSessionKind; reference: string | null; receipts?: readonly string[] | null;
  sourcePending?: boolean; sourceUnavailable?: boolean };
export function LearningSessionOutcome({ sourcePending = false, sourceUnavailable = false, ...props }: Props) {
  const access = useLearningRollout();
  if (!access.enabled || !access.ownerId) return null;
  if (sourceUnavailable || sourcePending) return <p role="status" className="mt-4 rounded-2xl border border-pink-100 bg-pink-50 p-4 text-sm text-slate-600">
    {sourceUnavailable ? 'Một số hoạt động chưa được xác nhận thành tích. Bạn vẫn có thể tiếp tục học.'
      : 'Kết quả luyện tập vẫn được giữ. Đang xác nhận các hoạt động học tập…'}
  </p>;
  if (!props.reference) return null;
  return <Outcome key={`${access.ownerId}:${props.kind}:${props.reference}`} {...props} reference={props.reference} owner={access.ownerId} />;
}
function Outcome({ kind, reference, receipts = null, owner }: Props & { reference: string; owner: string }) {
  const result = useLearningSessionResult(kind, reference, owner, true, receipts);
  return result ? <SessionResult result={result} title="Tiến độ phiên học" scope="session" className="mt-6" /> : null;
}
