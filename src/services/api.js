const config=window.__APP_CONFIG__||{};
export const live=Boolean(config.url&&config.anon);
export const client=live?window.supabase.createClient(config.url,config.anon):null;
export async function api(action,args={}){
 if(!live)throw Error('실제 이메일 인증은 서버 연결 후 사용할 수 있습니다. 아래 로컬 시연으로 화면을 확인하세요.');
 const {data:{session}}=await client.auth.getSession();
 const r=await fetch(config.url+'/functions/v1/attendance-api',{method:'POST',headers:{'Content-Type':'application/json',apikey:config.anon,Authorization:'Bearer '+(session?.access_token||config.anon)},body:JSON.stringify({action,args})});
 let d;try{d=await r.json();}catch{throw Error('서버 응답을 읽지 못했습니다.');}
 if(!r.ok||d.error)throw Error(d.error||'처리 실패');return d;
}
