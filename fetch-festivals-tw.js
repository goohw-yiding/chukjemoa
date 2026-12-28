// 중문 번체(대만·홍콩) 축제(ChtService2 searchFestival2 + detailCommon2) → data/festivals_tw.json
// ※ 간체(zh)와 별개 서비스다. 대만은 2026 방한 3위(연 193만)인데 번체판이 없어서 신설.
const fs=require('fs'), path=require('path'), https=require('https');
// ⚠️ 번체는 인증키가 따로다(ChtService2를 별도 활용신청하며 받은 키). tourapi-tw.key 우선.
const KEY=(function(){
  for(const f of ['tourapi-tw.key','tourapi.key']){
    try{ const k=fs.readFileSync(path.join(__dirname,f),'utf8').trim(); if(k) return k; }catch(e){}
  }
  throw new Error('tourapi-tw.key 또는 tourapi.key 가 필요합니다');
})();
const BASE='https://apis.data.go.kr/B551011/ChtService2';
const RMAP={'11':'首爾','26':'釜山','27':'大邱','28':'仁川','29':'光州','30':'大田','31':'蔚山','36':'世宗','41':'京畿','43':'忠北','44':'忠南','46':'全南','47':'慶北','48':'慶南','50':'濟州','51':'江原','52':'全北'};
function get(u){return new Promise((res,rej)=>{https.get(u,{headers:{'User-Agent':'chukjemoa'}},r=>{r.setEncoding('utf8'); let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
function ymd(d){return d.toISOString().slice(0,10).replace(/-/g,'');}
function cleanTitle(t){ t=(t||'').trim(); const i=t.indexOf('('); if(i>0 && /[가-힣]/.test(t.slice(i))) return t.slice(0,i).trim(); const j=t.indexOf('（'); if(j>0 && /[가-힣]/.test(t.slice(j))) return t.slice(0,j).trim(); return t; }
function hpUrl(s){ if(!s) return ''; const m=String(s).match(/href=["']?([^"'\s>]+)/i); return m?m[1]:''; }

async function main(){
  const start=new Date(new Date().getFullYear()-1,0,1);
  const esd=ymd(start); const rows=100; let page=1,total=Infinity,all=[];
  while((page-1)*rows<total){
    const url=`${BASE}/searchFestival2?serviceKey=${KEY}&MobileOS=ETC&MobileApp=chukjemoa&_type=json&numOfRows=${rows}&pageNo=${page}&eventStartDate=${esd}&arrange=A`;
    let txt; try{txt=await get(url);}catch(e){console.error('req err',e.message);break;}
    let j; try{j=JSON.parse(txt);}catch(e){console.error('parse err',txt.slice(0,200));break;}
    const b=j.response&&j.response.body; if(!b){console.error('no body',txt.slice(0,200));break;}
    total=Number(b.totalCount)||0; let items=b.items&&b.items.item; if(!items)break; if(!Array.isArray(items))items=[items];
    all.push(...items); process.stdout.write(`\rpage ${page}/${Math.ceil(total/rows)} (${all.length}/${total})`);
    if(items.length<rows)break; page++; if(page>60)break;
  }
  console.log('');
  const seen=new Set(), out=[];
  for(const it of all){
    if(!it.contentid||seen.has(it.contentid))continue; seen.add(it.contentid);
    if(!it.title||!it.eventenddate)continue;
    out.push({ id:it.contentid, title:cleanTitle(it.title), start:it.eventstartdate, end:it.eventenddate,
      addr:(it.addr1||'').trim(), region:RMAP[it.lDongRegnCd]||'', img:it.firstimage||'', x:it.mapx||'', y:it.mapy||'', tel:(it.tel||'').trim() });
  }
  out.sort((a,b)=>(a.end||'').localeCompare(b.end||''));
  const fpath=path.join(__dirname,'data','festivals_tw.json'); const cache={};
  try{JSON.parse(fs.readFileSync(fpath,'utf8')).forEach(f=>{if(f.ov||f.hp)cache[f.id]={ov:f.ov||'',hp:f.hp||''};});}catch(e){}
  out.forEach(f=>{const c=cache[f.id];if(c){if(c.ov)f.ov=c.ov;if(c.hp)f.hp=c.hp;}});
  async function common(cid){const u=`${BASE}/detailCommon2?serviceKey=${KEY}&MobileOS=ETC&MobileApp=chukjemoa&_type=json&numOfRows=1&pageNo=1&contentId=${cid}`;try{const j=JSON.parse(await get(u));const it=j.response&&j.response.body&&j.response.body.items;const d=it&&it.item?(Array.isArray(it.item)?it.item[0]:it.item):null;if(!d)return null;return{ov:(d.overview||'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s{2,}/g,' ').trim().slice(0,600),hp:hpUrl(d.homepage)};}catch(e){return null;}}
  require('./keep-seen').festivals(out,fpath); // 목록에서 잠시 빠진 축제를 60일 지킨다(2026-12-28)
  const need=out.filter(f=>!f.gone&&!(f.ov||f.hp)).slice(0,600); let en=0;
  for(let i=0;i<need.length;i+=10){const ch=need.slice(i,i+10);const ds=await Promise.all(ch.map(f=>common(f.id)));ds.forEach((d,k)=>{if(d){if(d.ov){ch[k].ov=d.ov;en++;}if(d.hp)ch[k].hp=d.hp;}});process.stdout.write('\roverview '+Math.min(i+10,need.length)+'/'+need.length);}
  console.log('');
  fs.writeFileSync(fpath, JSON.stringify(out));
  const byr={}; out.forEach(f=>byr[f.region||'-']=(byr[f.region||'-']||0)+1);
  console.log('번체 축제 저장:', out.length, '| 개요:', out.filter(f=>f.ov).length, '| 지역:', JSON.stringify(byr));
}
main();
