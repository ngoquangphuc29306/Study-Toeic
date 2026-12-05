import { redirect } from 'next/navigation';

export default function ToeicTestsPage() {
  redirect('/app?tab=toeic-tests');
}
