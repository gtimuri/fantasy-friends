'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { loadRecap } from '@/lib/year-recap/load';
import { YEAR_RECAP_ENABLED } from '@/lib/year-recap/config';

type State={status:'loading'|'empty'|'error'|'disabled'}|{status:'ready';html:string};
export default function YearRecap(){
  const router=useRouter(), frame=useRef<HTMLIFrameElement>(null);
  const [state,setState]=useState<State>({status:'loading'});
  useEffect(()=>{
    if(!YEAR_RECAP_ENABLED){setState({status:'disabled'});return;}
    let active=true,revision=0,loadedUid:string|null=null;
    const load=async(uid:string|null)=>{
      if(!active)return;
      if(!uid){loadedUid=null;revision++;setState({status:'empty'});router.replace('/auth');return;}
      if(uid===loadedUid)return;
      loadedUid=uid;
      const current=++revision;
      setState({status:'loading'});
      try{
        const [model,response]=await Promise.all([loadRecap(supabase,uid),fetch('/year-recap/recap.html',{cache:'no-cache'})]);
        if(!response.ok)throw new Error('Template unavailable');
        const template=await response.text();
        if(!active||current!==revision)return;
        if(!model){setState({status:'empty'});return;}
        if(!template.includes('%%DATA%%')||!template.includes('%%ORIGIN%%'))throw new Error('Template invalid');
        // JSON is inert script data; escape HTML delimiters, including closing script.
        const json=JSON.stringify({model,origin:window.location.origin}).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
        const html=template.replace('%%ORIGIN%%',()=>window.location.origin).replace('%%DATA%%',()=>json);
        setState({status:'ready',html});
      }catch{
        if(active&&current===revision)setState({status:'error'});
      }
    };
    // Supabase callbacks must not await further auth calls while the auth lock is held.
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
      window.setTimeout(()=>void load(session?.user.id??null),0);
    });
    supabase.auth.getSession().then(({data,error})=>{if(error){if(active)setState({status:'error'});return;}void load(data.session?.user.id??null);});
    return()=>{active=false;revision++;subscription.unsubscribe();};
  },[router]);
  useEffect(()=>{
    const onMessage=(event:MessageEvent)=>{
      if(event.source===frame.current?.contentWindow&&event.origin==='null'&&event.data?.type==='ff-year-recap-close')router.push('/epl/squad');
    };
    window.addEventListener('message',onMessage);
    return()=>window.removeEventListener('message',onMessage);
  },[router]);
  return <div className="fixed inset-0 z-[100] bg-[#0c1820]">
    {state.status==='ready' ? <iframe ref={frame} className="h-full w-full border-0" title="Fantasy & Friends — итоги АПЛ 2026" sandbox="allow-scripts allow-downloads" referrerPolicy="no-referrer" srcDoc={state.html}/> :
      <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
        <p role="status" className="text-xl font-bold text-white">{state.status==='loading'?'Собираем твои итоги…':state.status==='disabled'?'Итоги 2026 ещё не опубликованы':state.status==='empty'?'У тебя пока нет сохранённых итогов АПЛ':'Не удалось загрузить итоговый срез. Попробуй ещё раз позже.'}</p>
        <button className="rounded-lg bg-white/10 px-5 py-3" onClick={()=>router.push('/epl/squad')}>Назад к составу</button>
      </div>}
  </div>;
}
