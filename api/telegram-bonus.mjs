import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const channel = '@art_podarunok';
const keyboard = { inline_keyboard: [
  [{text:'📲 Підписатися на канал',url:'https://t.me/art_podarunok'}],
  [{text:'✅ Перевірити підписку',callback_data:'check_subscription'}]
]};
const consume = "local v=redis.call('GET',KEYS[1]); if v=='issued' then redis.call('SET',KEYS[1],'used'); return 1 elseif v=='used' then return 2 else return 0 end";
const member = m => ['creator','administrator','member'].includes(m?.status) || (m?.status==='restricted' && m.is_member===true);
const validSecret = (a,b) => typeof a==='string' && Boolean(b) && timingSafeEqual(createHash('sha256').update(a).digest(),createHash('sha256').update(b).digest());

export function deriveSecrets(secret) {
  if (typeof secret!=='string' || !/^[a-f0-9]{64}$/i.test(secret)) return null;
  const derive=label=>createHmac('sha256',Buffer.from(secret,'hex')).update(label).digest('hex');
  return {hook:derive('podarunok:giftwrap:webhook:v1'),codeKey:derive('podarunok:giftwrap:coupon:v1'), setup:derive('podarunok:giftwrap:setup:v1')};
}
export function buildHandler(env=process.env, http=fetch) {
  const secrets=deriveSecrets(env.TELEGRAM_BONUS_SECRET);
  const token=env.TELEGRAM_BONUS_BOT_TOKEN, hook=env.TELEGRAM_BONUS_WEBHOOK_SECRET||secrets?.hook;
  const url=env.TELEGRAM_BONUS_REDIS_URL||env.KV_REST_API_URL, redisToken=env.TELEGRAM_BONUS_REDIS_TOKEN||env.KV_REST_API_TOKEN;
  const codeKey=env.TELEGRAM_BONUS_CODE_SECRET||secrets?.codeKey, admin=env.TELEGRAM_BONUS_ADMIN_ID;
  const keyFor=code=>'podarunok:giftwrap:v1:'+createHash('sha256').update(code).digest('hex');
  const codeFor=id=>'ART-'+createHmac('sha256',codeKey).update('giftwrap:v1:'+id).digest('hex').slice(0,16).toUpperCase();
  async function call(endpoint, body, headers={}, telegram=false) {
    const r=await http(endpoint,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(4500)});
    if(!r.ok) throw new Error('service response');
    const j=await r.json();
    if(telegram ? j.ok!==true : (j.error || !Object.hasOwn(j,'result'))) throw new Error('service result');
    return j.result;
  }
  const tg=(method,body)=>call('https://api.telegram.org/bot'+token+'/'+method,body,{},true);
  const kv=(...command)=>call(url,command,{Authorization:'Bearer '+redisToken});
  const send=(chat_id,text,reply_markup)=>tg('sendMessage',{chat_id,text,reply_markup,parse_mode:'HTML'});
  const pending=id=>'podarunok:giftwrap:pending:'+keyFor(codeFor(id));
  async function issue(id, automatic=false) {
      const code=codeFor(id), key=keyFor(code);
      const inserted=await kv('SET',key,'issued','NX');
      if(automatic && inserted!=='OK') return;
      const state=await kv('GET',key);
      if(state==='used') { await send(id,'Цей бонус уже використано.'); return; }
      if(state!=='issued') throw new Error('missing issue state');
      await send(id,'🎁 <b>Ваш код на подарункову упаковку</b>\n\n<code>'+code+'</code>\n\nПокажіть код під час підтвердження замовлення, і ми додамо подарункову упаковку.');
  }
  async function handle(u) {
    const change=u.chat_member;
    if(change) {
      const id=change.new_chat_member?.user?.id;
      if(change.chat?.type==='channel' && ('@'+change.chat.username?.toLowerCase())===channel
        && Number.isSafeInteger(id) && !change.new_chat_member?.user?.is_bot
        && !member(change.old_chat_member) && member(change.new_chat_member)
        && await kv('GET',pending(id))==='waiting') await issue(id,true);
      return;
    }
    const q=u.callback_query;
    if(q && q.data==='check_subscription' && Number.isSafeInteger(q.from?.id) && q.message?.chat?.type==='private' && q.message.chat.id===q.from.id) {
      await tg('answerCallbackQuery',{callback_query_id:q.id}).catch(()=>{});
      const id=q.from.id;
      let status;
      try { status=await tg('getChatMember',{chat_id:channel,user_id:id}); }
      catch { await send(id,'Не вдалося перевірити підписку. Спробуйте ще раз трохи пізніше.',keyboard); return; }
      if(!member(status)) { await send(id,'👋 Поки не бачу вашої підписки. Підпишіться на канал, а потім поверніться й натисніть «Перевірити підписку».',keyboard); return; }
      await issue(id);
      return;
    }
    const m=u.message;
    if(m?.chat?.type!=='private' || !Number.isSafeInteger(m.from?.id) || m.chat.id!==m.from.id || typeof m.text!=='string') return;
    const text=m.text.trim();
    if(/^\/start(?:@artpodarunok_bot)?(?:\s|$)/i.test(text)) {
      await kv('SET',pending(m.from.id),'waiting','EX',86400);
      const status=await tg('getChatMember',{chat_id:channel,user_id:m.from.id}).catch(()=>null);
      if(member(status)) { await issue(m.from.id); return; }
      await send(m.chat.id,'🎨 <b>Вітаємо в Art Podarunok!</b>\n\nПеретворіть улюблене фото на картину, яку розмалюєте власноруч. А за підписку на наш канал додамо до замовлення подарункову упаковку 🎁\n\n1️⃣ Підпишіться на канал.\n2️⃣ Після підписки код автоматично з’явиться в цьому чаті. Якщо не прийшов, поверніться сюди й натисніть «Перевірити підписку».',keyboard);
      return;
    }
    if(/^\/(?:checkcode|redeem)\s/i.test(text)) {
      const command=text.match(/^\/(checkcode|redeem)\s+(ART-[A-F0-9]{16})$/i);
      if(!command) return;
      if(String(m.from.id)!==admin) {
        const who=await tg('getChatMember',{chat_id:channel,user_id:m.from.id}).catch(()=>null);
        if(who?.status!=='creator') return;
      }
      const key=keyFor(command[2].toUpperCase());
      if(command[1].toLowerCase()==='checkcode') {
        const state=await kv('GET',key);
        await send(m.chat.id,state==='issued'?'Код дійсний і ще не використаний.':state==='used'?'Код уже використано.':'Код не знайдено.');
      } else {
        const result=await kv('EVAL',consume,1,key);
        await send(m.chat.id,result===1?'Код погашено. Додайте подарункову упаковку до замовлення.':result===2?'Код уже використано.':'Код не знайдено.');
      }
    }
  }
  const expectedWebhook='https://love-podarunok.vercel.app/api/telegram-bonus';
  const configured=()=>Boolean(token && url && redisToken && codeKey);
  async function setup(res, mode) {
    if(!configured()) return res.status(503).json({ok:false,stage:'config'});
    let stage='bot_identity';
    try {
      const me=await tg('getMe',{});
      if(me.username?.toLowerCase()!=='artpodarunok_bot') return res.status(409).json({ok:false,stage});
      stage='channel_rights';
      const bot=await tg('getChatMember',{chat_id:channel,user_id:me.id});
      if(bot.status!=='administrator') return res.status(409).json({ok:false,stage});
      stage='storage';
      if(await kv('PING')!=='PONG') return res.status(503).json({ok:false,stage});
      stage='webhook';
      const info=await tg('getWebhookInfo',{});
      if(info.url && info.url!==expectedWebhook) return res.status(409).json({ok:false,stage:'other_webhook'});
      if(mode==='connect' && await tg('setWebhook',{url:expectedWebhook,secret_token:hook,allowed_updates:['message','callback_query','chat_member']})!==true) return res.status(503).json({ok:false,stage});
      const confirmed=await tg('getWebhookInfo',{});
      const active=confirmed.url===expectedWebhook && ['message','callback_query','chat_member'].every(x=>confirmed.allowed_updates?.includes(x));
      return res.status(active?200:503).json({ok:active,storage:true,botAdmin:true,webhook:active,pending:Number(confirmed.pending_update_count)||0});
    } catch { return res.status(503).json({ok:false,stage}); }
  }
  return async function handler(req,res) {
    if(req.method!=='POST') return res.status(405).end();
    if (validSecret(req.headers.authorization, secrets?.setup && 'Bearer '+secrets.setup)) {
      const mode=req.body?.mode;
      if(mode==='connect'||mode==='status') return setup(res,mode);
      return res.status(400).end();
    }
    if(!validSecret(req.headers['x-telegram-bot-api-secret-token'],hook)) return res.status(401).end();
    if(!configured()) return res.status(503).end();
    let payload=req.body;
    if(typeof payload==='string') {try{payload=JSON.parse(payload);}catch{return res.status(400).end();}}
    if(!payload || !Number.isSafeInteger(payload.update_id)) return res.status(400).end();
    try { await handle(payload); return res.status(200).end(); }
    catch { return res.status(503).end(); }
  };
}

export default buildHandler();
