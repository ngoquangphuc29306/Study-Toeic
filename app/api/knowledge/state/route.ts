import { createClient } from '@/lib/supabase/server';
import { getKnowledgeArticleById } from '@/features/toeic-knowledge/server/catalog';
import { handleKnowledgeState } from '@/features/toeic-knowledge/server/stateHandlers';
export const dynamic='force-dynamic';
async function handle(request:Request) {
  const client=await createClient();
  return handleKnowledgeState(request,{
    async authenticate(){const {data,error}=await client.auth.getUser();return error?null:data.user?.id??null;},
    findArticle:getKnowledgeArticleById,
    async listStates(){const {data,error}=await client.from('toeic_knowledge_user_state').select('*');if(error)throw error;return data??[];},
    async patch(action){
      const {data,error}=await client.rpc('patch_toeic_knowledge_state',{
        p_article_id:action.articleId,p_action:action.action,p_value:action.action==='position'?null:action.value,
        p_revision:action.action==='favorite'?null:action.revision,p_section_id:action.action==='position'?action.sectionId:null,
        p_expected_position_version:action.action==='position'?action.expectedPositionVersion:null,
      });if(error)throw error;return data;
    },
  });
}
export const GET=handle;
export const POST=handle;
