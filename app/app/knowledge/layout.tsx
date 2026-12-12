import { requireKnowledgeUser } from '@/features/toeic-knowledge/server/requireKnowledgeUser';
import { KnowledgeChrome } from '@/features/toeic-knowledge/components/KnowledgeChrome';
export const dynamic='force-dynamic';
export default async function KnowledgeLayout({children}:{children:React.ReactNode}){
 const user=await requireKnowledgeUser();return <KnowledgeChrome userId={user.id}>{children}</KnowledgeChrome>;
}
