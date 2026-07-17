import http from "node:http";
import nodemailer from "nodemailer";
const required=["SMTP_HOST","SMTP_PORT","SMTP_USER","SMTP_PASS","SMTP_FROM","MAIL_RELAY_SECRET"];
for(const key of required)if(!process.env[key])throw new Error(`${key}_required`);
const transport=nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT),secure:process.env.SMTP_SECURE==="true",auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}});
function json(response,status,body){response.writeHead(status,{"content-type":"application/json","cache-control":"no-store"});response.end(JSON.stringify(body));}
const server=http.createServer((request,response)=>{
  if(request.method==="GET"&&request.url==="/health")return json(response,200,{ok:true});
  if(request.method!=="POST"||request.url!=="/send")return json(response,404,{error:"not_found"});
  if(request.headers.authorization!==`Bearer ${process.env.MAIL_RELAY_SECRET}`)return json(response,401,{error:"unauthorized"});
  let raw="";request.on("data",chunk=>{raw+=chunk;if(raw.length>256_000)request.destroy();});request.on("end",async()=>{try{const body=JSON.parse(raw);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.to||""))||!body.subject||(!body.text&&!body.html))return json(response,400,{error:"invalid_mail"});await transport.sendMail({from:process.env.SMTP_FROM,to:String(body.to),subject:String(body.subject).slice(0,180),text:String(body.text||""),html:String(body.html||"")});json(response,200,{ok:true});}catch(error){console.error("send_failed",error instanceof Error?error.message:"unknown");json(response,502,{error:"send_failed"});}});
});
server.listen(3001,"0.0.0.0",()=>console.log("mail_relay_ready"));
