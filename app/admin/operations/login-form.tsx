"use client";
import { useState } from "react";
import { adaptiveFetch } from "@/lib/adaptive-captcha-client";

export function OperationsLoginForm(){
  const [email,setEmail]=useState("");
  const [message,setMessage]=useState("");
  const [sending,setSending]=useState(false);
  async function submit(event:React.FormEvent){
    event.preventDefault();setSending(true);setMessage("");
    const response=await adaptiveFetch("/api/auth/request",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email})});
    const result=await response.json() as {message:string};setMessage(result.message);setSending(false);
  }
  return <form className="ops-login-form" onSubmit={submit}>
    <label>管理员邮箱<input type="email" required value={email} onChange={(event)=>setEmail(event.target.value)} placeholder="输入接收运营通知的邮箱"/></label>
    <button disabled={sending}>{sending?"正在发送…":"发送免密登录链接"}<span>→</span></button>
    {message&&<p>{message}</p>}
  </form>;
}
