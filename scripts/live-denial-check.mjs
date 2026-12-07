import assert from 'node:assert/strict';
const root='https://lgnlijjtpwkqoavkddhb.supabase.co',key='sb_publishable_jZ0usWSUj9FTHBfkAht7TQ_jkFdSkmS';
const cases=[
 ['anonymous private profile read','/rest/v1/pixelid_profiles?select=id',{headers:{apikey:key}},[401,403]],
 ['anonymous private backup read','/rest/v1/pixelos_workspaces?select=user_id',{headers:{apikey:key}},[401,403]],
 ['anonymous public projection','/rest/v1/rpc/pixelid_public_profile',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({handle:'pixelid_test_missing'})},[200]],
 ['account action without bearer','/functions/v1/pixelid-account-action',{method:'POST',headers:{Origin:'https://pixelid-account.heapedankle2.chatgpt.site','Content-Type':'application/json'},body:'{"action":"admin-overview"}'},[401]],
 ['account action with forged bearer','/functions/v1/pixelid-account-action',{method:'POST',headers:{Origin:'https://pixelid-account.heapedankle2.chatgpt.site',Authorization:'Bearer invalid','Content-Type':'application/json'},body:'{"action":"admin-overview"}'},[401]],
 ['account action from disallowed origin','/functions/v1/pixelid-account-action',{method:'POST',headers:{Origin:'https://untrusted.example','Content-Type':'application/json'},body:'{}'},[403]]
];
for(const [label,path,options,expected] of cases){const r=await fetch(root+path,options);const body=await r.text();assert(expected.includes(r.status),label+' unexpected HTTP '+r.status);if(label==='anonymous public projection')assert.deepEqual(JSON.parse(body),[]);console.log('PASS '+label+' (HTTP '+r.status+')')}
