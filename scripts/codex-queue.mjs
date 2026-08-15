#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const file=fileURLToPath(import.meta.url);const root=path.resolve(path.dirname(file),"..");const queueRoot=path.join(root,".codex-queue","jobs");const base=(process.env.CODEX_QUEUE_URL||"https://web.5656ai.com").replace(/\/$/,"");const service=process.env.CODEX_QUEUE_KEYCHAIN_SERVICE||"web-5656ai-codex-worker";const account=process.env.CODEX_QUEUE_KEYCHAIN_ACCOUNT||os.userInfo().username;const workerId=process.env.CODEX_QUEUE_WORKER_ID||`mac-${os.hostname().replace(/[^a-zA-Z0-9._-]/g,"-").slice(0,50)}`;const command=process.argv[2]||"help";
if(Number(process.versions.node.split(".")[0])<22){const nvm=path.join(os.homedir(),".nvm","versions","node");const candidates=fs.existsSync(nvm)?fs.readdirSync(nvm).filter((name)=>Number(name.replace(/^v/,"").split(".")[0])>=22).sort().reverse():[];const node=candidates.map((name)=>path.join(nvm,name,"bin","node")).find(fs.existsSync);if(!node)throw new Error("Node.js 22+ is required");execFileSync(node,[file,...process.argv.slice(2)],{stdio:"inherit",env:process.env});process.exit(0);}
function authToken(){if(process.env.CODEX_WORKER_TOKEN)return process.env.CODEX_WORKER_TOKEN.trim();try{return execFileSync("security",["find-generic-password","-s",service,"-a",account,"-w"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim();}catch{throw new Error(`队列令牌未配置，请存入macOS Keychain服务 ${service}`);}}
function dir(id){return path.join(queueRoot,String(id));}function lease(id){return JSON.parse(fs.readFileSync(path.join(dir(id),".lease.json"),"utf8"));}function privateWrite(target,value){fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,value,{mode:0o600});}
async function call(url,init={},leaseToken=""){const response=await fetch(`${base}${url}`,{...init,headers:{authorization:`Bearer ${authToken()}`,...(leaseToken?{"x-job-lease":leaseToken}:{}),...init.headers}});if(!response.ok&&response.status!==204)throw new Error(`queue_http_${response.status}_${(await response.text()).slice(0,400)}`);return response;}
function attributeValues(html,name){return [...html.matchAll(new RegExp(`${name}=["']([^"']+)["']`,"gi"))].map((match)=>match[1].trim()).filter(Boolean);}
function validateHomepageOutput(html,proposal,serviceTier){
  const variantCount=serviceTier==="TASTER"?1:serviceTier==="STANDARD"?2:serviceTier==="EXPERIENCE"?3:0;
  if(!variantCount)return;
  const minimumCharacters=variantCount===1?12_000:variantCount===2?19_000:26_000;
  const checks=[
    [html.length>=minimumCharacters,"homepage_preview_too_shallow"],
    [/<meta[^>]+name=["']viewport["']/i.test(html)&&/@media\s*\(/i.test(html),"responsive_layout_required"],
    [/<main[\s>]/i.test(html)&&/<footer[\s>]/i.test(html),"complete_page_structure_required"],
    [!/lorem ipsum|todo:|placeholder text|待补充|敬请期待/i.test(html),"placeholder_content_forbidden"],
    [!/(?:src|href)=["']https?:\/\//i.test(html),"external_requests_forbidden"],
    [new Set(attributeValues(html,"data-home-variant")).size>=variantCount,"insufficient_home_variants"],
    [new Set(attributeValues(html,"data-design-direction")).size>=variantCount&&new Set(attributeValues(html,"data-layout-signature")).size>=variantCount,"variant_direction_metadata_required"],
    [attributeValues(html,"data-page-section").length>=variantCount*5,"insufficient_sections_per_variant"],
    [!(html.match(/<button\b[^>]*>/gi)||[]).some((tag)=>!/data-(?:demo-action|variant-switch)=/i.test(tag)),"button_feedback_metadata_required"],
    [attributeValues(html,"data-demo-action").length>=variantCount*2,"insufficient_demo_interactions"],
    [/data-demo-feedback=["'][^"']+["'][^>]*aria-live=|aria-live=["'][^"']+["'][^>]*data-demo-feedback=/i.test(html),"demo_feedback_region_required"],
    [/addEventListener\s*\(\s*["']click["']/i.test(html),"click_feedback_handler_required"],
    [Array.isArray(proposal.qa)&&proposal.qa.length>=6&&proposal.qa.every((item)=>typeof item==="string"&&item.trim().length>=4),"documented_qa_required"],
  ];
  const failed=checks.find(([passed])=>!passed);
  if(failed)throw new Error(`homepage_quality_gate_failed_${failed[1]}`);
}
async function claim(quiet=false){fs.mkdirSync(queueRoot,{recursive:true});const response=await call("/api/internal/codex-worker/claim",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({workerId})});if(response.status===204){const result={ok:true,claimed:false,message:"NO_JOB"};if(!quiet)console.log(JSON.stringify(result));return result;}const payload=await response.json();const target=dir(payload.job.id);fs.mkdirSync(path.join(target,"input"),{recursive:true});fs.mkdirSync(path.join(target,"output"),{recursive:true});privateWrite(path.join(target,"job.json"),JSON.stringify({...payload.job,protocolVersion:payload.protocolVersion,policyVersion:payload.policyVersion},null,2));privateWrite(path.join(target,".lease.json"),JSON.stringify({leaseToken:payload.leaseToken,leaseMinutes:payload.leaseMinutes,claimedAt:new Date().toISOString()}));for(const item of payload.job.files||[]){const responseFile=await call(new URL(item.url).pathname,{method:"GET"},payload.leaseToken);const name=String(item.name).replace(/[^\p{L}\p{N}._-]+/gu,"_").slice(-120)||`file-${item.id}`;fs.writeFileSync(path.join(target,"input",`${item.id}-${name}`),Buffer.from(await responseFile.arrayBuffer()),{mode:0o600});}const result={ok:true,claimed:true,jobId:String(payload.job.id),jobDir:target,projectType:payload.job.projectType};console.log(JSON.stringify(result));return result;}
function positive(value,fallback,name){const parsed=Number(value??fallback);if(!Number.isFinite(parsed)||parsed<=0)throw new Error(`${name}_must_be_positive`);return parsed;}
async function watch(){const interval=positive(process.argv[3],10,"interval_seconds");const windowSeconds=positive(process.argv[4],50,"window_seconds");const end=Date.now()+windowSeconds*1000;let checks=0;while(true){checks++;const result=await claim(true);if(result.claimed)return;if(Date.now()+interval*1000>end){console.log(JSON.stringify({ok:true,claimed:false,message:"NO_JOB",checks}));return;}await new Promise((resolve)=>setTimeout(resolve,interval*1000));}}
async function heartbeat(id,stage="PROTOTYPING"){const current=lease(id);const response=await call(`/api/internal/codex-worker/jobs/${id}/heartbeat`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({stage})},current.leaseToken);console.log(await response.text());}
async function upload(id){
  const target=dir(id);
  const current=lease(id);
  const preview=path.join(target,"output","preview.html");
  const proposal=path.join(target,"output","proposal.json");
  if(!fs.existsSync(preview)||!fs.existsSync(proposal))throw new Error("output/preview.html and output/proposal.json are required");
  const proposalText=fs.readFileSync(proposal,"utf8");
  const proposalData=JSON.parse(proposalText);
  const job=JSON.parse(fs.readFileSync(path.join(target,"job.json"),"utf8"));
  validateHomepageOutput(fs.readFileSync(preview,"utf8"),proposalData,job.serviceTier);
  const output=path.join(target,"output");
  const source=path.join(output,"source.zip");
  if(!fs.existsSync(source)){
    const readme=path.join(output,"README.txt");
    if(!fs.existsSync(readme))privateWrite(readme,"5656AI 首页方案前端交付\n\n1. 双击 preview.html 可查看本套餐包含的全部首页或核心工作台方案。\n2. preview.html 同时包含这些方案的可编辑前端源代码与方案切换方式。\n3. proposal.json 包含需求理解、功能规划、工时与报价。\n4. 本交付仅包含约定数量的首页或核心工作台前端方案，不包含完整网站或系统，也不包含生产数据库、后台接口、账号登录、真实支付和正式部署。\n");
    execFileSync("zip",["-j","-q",source,preview,proposal,readme]);
  }
  if(fs.statSync(source).size>10*1024*1024)throw new Error("source.zip exceeds 10MB");
  const form=new FormData();
  form.set("proposal",proposalText);
  form.set("preview",new File([fs.readFileSync(preview)],"preview.html",{type:"text/html"}));
  form.set("source",new File([fs.readFileSync(source)],"source.zip",{type:"application/zip"}));
  const response=await call(`/api/internal/codex-worker/jobs/${id}/result`,{method:"POST",body:form},current.leaseToken);
  const result=await response.json();
  privateWrite(path.join(target,"delivered.json"),JSON.stringify({...result,deliveredAt:new Date().toISOString()},null,2));
  console.log(JSON.stringify(result));
}
async function fail(id,reason,retryable=true){const current=lease(id);const response=await call(`/api/internal/codex-worker/jobs/${id}/fail`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({reason,retryable})},current.leaseToken);console.log(await response.text());}
async function showcaseCreate(filePath){const target=path.resolve(filePath||"");if(!filePath||!fs.existsSync(target))throw new Error("showcase_spec_file_required");const parsed=JSON.parse(fs.readFileSync(target,"utf8"));const items=Array.isArray(parsed)?parsed:[parsed];const results=[];for(const item of items){const response=await call("/api/internal/showcases",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(item)});results.push(await response.json());}console.log(JSON.stringify({ok:true,count:results.length,items:results},null,2));}
async function showcaseList(){const response=await call("/api/internal/showcases");console.log(JSON.stringify(await response.json(),null,2));}
async function showcasePublish(id){if(!id)throw new Error("showcase_id_required");const response=await call(`/api/internal/showcases/${id}/publish`,{method:"POST"});console.log(JSON.stringify(await response.json(),null,2));}
async function showcaseRevise(id,message){if(!id||!message)throw new Error("showcase_id_and_revision_required");const response=await call(`/api/internal/showcases/${id}/revise`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({message})});console.log(JSON.stringify(await response.json(),null,2));}
async function manualPayments(){const response=await call("/api/internal/manual-payment/reviews");console.log(JSON.stringify(await response.json(),null,2));}
async function manualPayment(id,action,message){if(!id||!["CHECKING","RETRY","NEEDS_ADMIN"].includes(String(action||"").toUpperCase()))throw new Error("manual_payment_id_and_action_required");const response=await call("/api/internal/manual-payment/reviews",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:Number(id),action:String(action).toUpperCase(),message:message||""})});console.log(JSON.stringify(await response.json(),null,2));}
try{if(command==="claim")await claim();else if(command==="watch")await watch();else if(command==="heartbeat")await heartbeat(process.argv[3],process.argv[4]);else if(command==="upload")await upload(process.argv[3]);else if(command==="fail")await fail(process.argv[3],process.argv.slice(4).filter((item)=>!item.startsWith("--")).join(" ")||"自动制作失败",!process.argv.includes("--final"));else if(command==="showcase-create")await showcaseCreate(process.argv[3]);else if(command==="showcase-list")await showcaseList();else if(command==="showcase-publish")await showcasePublish(process.argv[3]);else if(command==="showcase-revise")await showcaseRevise(process.argv[3],process.argv.slice(4).join(" "));else if(command==="manual-payments")await manualPayments();else if(command==="manual-payment")await manualPayment(process.argv[3],process.argv[4],process.argv.slice(5).join(" "));else console.log("用法: node scripts/codex-queue.mjs claim|watch [间隔秒数] [持续秒数]|heartbeat <jobId> <stage>|upload <jobId>|fail <jobId> <原因> [--final]|showcase-create <spec.json>|showcase-list|showcase-publish <id>|showcase-revise <id> <修改要求>|manual-payments|manual-payment <id> CHECKING|RETRY|NEEDS_ADMIN [说明]");}catch(error){console.error(JSON.stringify({ok:false,error:String(error?.message||error)}));process.exitCode=1;}
