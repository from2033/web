const siteUrl="https://web.5656ai.com";
const baiduSite="web.5656ai.com";

export async function submitToBaidu(urls:string[]){
  const token=process.env.BAIDU_SEARCH_TOKEN?.trim();
  if(!token||urls.length===0)return {configured:false,submitted:false};
  const unique=[...new Set(urls.filter((url)=>url.startsWith(`${siteUrl}/`)||url===siteUrl))];
  if(unique.length===0)return {configured:true,submitted:false};
  try{
    const response=await fetch(`http://data.zz.baidu.com/urls?site=${encodeURIComponent(baiduSite)}&token=${encodeURIComponent(token)}`,{method:"POST",headers:{"content-type":"text/plain"},body:unique.join("\n")});
    return {configured:true,submitted:response.ok};
  }catch{return {configured:true,submitted:false}}
}
