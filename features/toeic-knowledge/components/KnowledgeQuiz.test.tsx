// @vitest-environment jsdom
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { mount, click, button } from '@/features/synonym-practice/components/test-utils/dom';
import { KnowledgeQuiz } from './KnowledgeQuiz';
let dom:Awaited<ReturnType<typeof mount>>;
beforeEach(()=>vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true));
afterEach(async()=>{if(dom)await dom.unmount();vi.unstubAllGlobals();});
it('requires selection, checks, explains, locks, resets without persisting answers',async()=>{
 const spy=vi.spyOn(Storage.prototype,'setItem');
 dom=await mount(<KnowledgeQuiz block={{id:'quiz',instruction:'Chọn đáp án',contextMarkdown:'Shared dialogue',questions:[{id:'q1',promptMarkdown:'The room is ___ equipped.',options:[{id:'A',text:'full'},{id:'B',text:'fully'},{id:'C',text:'fullness'}],answerId:'B',explanationMarkdown:'Cần trạng từ bổ nghĩa.'}]}}/>);
 expect(button(dom.container,'Kiểm tra').disabled).toBe(true);expect(dom.container.textContent).not.toContain('Cần trạng từ');
 await click(dom.container.querySelectorAll<HTMLInputElement>('input')[1]);await click(button(dom.container,'Kiểm tra'));
 expect(dom.container.textContent).toContain('Chính xác');expect(dom.container.textContent).toContain('Cần trạng từ');
 expect(dom.container.querySelector<HTMLInputElement>('input')!.disabled).toBe(true);
 await click(button(dom.container,'Làm lại'));expect(dom.container.textContent).not.toContain('Cần trạng từ');expect(spy).not.toHaveBeenCalled();spy.mockRestore();
});
