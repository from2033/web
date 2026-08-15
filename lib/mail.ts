type MailAttachment={filename:string;contentType:"image/png"|"image/jpeg";contentBase64:string;cid?:string};
type Mail={to:string;subject:string;html:string;text:string;attachments?:MailAttachment[]};

export async function sendMail(mail:Mail){
  const url=process.env.MAIL_RELAY_URL?.trim();
  const secret=process.env.MAIL_RELAY_SECRET?.trim();
  if(!url||!secret){console.warn("mail_relay_not_configured");return false;}
  try{
    const response=await fetch(url,{method:"POST",headers:{"content-type":"application/json",authorization:`Bearer ${secret}`},body:JSON.stringify(mail)});
    if(!response.ok)console.warn("mail_relay_failed",response.status);
    return response.ok;
  }catch(error){console.warn("mail_relay_unavailable",String(error));return false;}
}

function escapeHtml(value:string){return value.replace(/[&<>"']/g,(char)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]!);}
function ownerRecipient(){return (process.env.ORDER_ALERT_RECIPIENT||process.env.PAYMENT_ALERT_RECIPIENT||"").trim();}
function yuan(amountCents:number){return `¥${(amountCents/100).toFixed(2)}`;}

export function orderMail(to:string,name:string,orderNo:string,orderUrl:string,tierName?:string,amountCents?:number){
  const detail=tierName&&amountCents!==undefined?`\n所选套餐：${tierName}\n专属应付金额：${yuan(amountCents)}`:"";
  const detailHtml=tierName&&amountCents!==undefined?`<p style="padding:12px 16px;background:#eff6ff;border-radius:9px"><b>所选套餐：</b>${escapeHtml(tierName)}<br><b>专属应付金额：</b><strong style="font-size:20px;color:#1d4ed8">${yuan(amountCents)}</strong></p>`:"";
  return sendMail({to,subject:`你的 5656AI 订单已创建：${orderNo}`,text:`${name}，你的订单已创建。${detail}\n请通过此链接付款或查看制作进度：${orderUrl}`,html:`<div style="font:14px/1.8 Arial;color:#334155;max-width:600px"><h2 style="color:#0f172a">订单已创建</h2><p>${escapeHtml(name)}，我们已经收到你的想法。</p><p><b>订单号：</b>${escapeHtml(orderNo)}</p>${detailHtml}<p><a href="${escapeHtml(orderUrl)}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px">查看订单与付款</a></p><p style="color:#64748b">即使关闭页面，也可以从这封邮件回来查看进度。付款时请严格按订单页显示金额输入。</p></div>`});
}

export function newOrderOwnerMail(input:{orderNo:string;orderUrl:string;amountCents:number;tierName?:string;customerName:string;email:string;mobile:string;projectType:string;idea:string}){
  const to=ownerRecipient();if(!to)return Promise.resolve(false);
  const summary=input.idea.replace(/\s+/g," ").slice(0,320);
  return sendMail({
    to,
    subject:`【5656AI 新订单·待支付】${yuan(input.amountCents)} · ${input.orderNo}`,
    text:`网站收到一笔待支付订单。\n订单号：${input.orderNo}\n所选套餐：${input.tierName||"未标注"}\n专属应付金额：${yuan(input.amountCents)}\n客户：${input.customerName}\n邮箱：${input.email}\n手机号：${input.mobile||"未填写"}\n项目类型：${input.projectType}\n需求：${summary}\n订单链接：${input.orderUrl}`,
    html:`<div style="font:14px/1.8 Arial;color:#334155;max-width:640px"><h2 style="color:#0f172a">网站收到新订单</h2><p style="padding:14px 18px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px"><b>当前状态：</b>待支付<br><b>所选套餐：</b>${escapeHtml(input.tierName||"未标注")}<br><b>专属应付金额：</b><strong style="font-size:22px;color:#1d4ed8">${yuan(input.amountCents)}</strong></p><p><b>订单号：</b>${escapeHtml(input.orderNo)}<br><b>客户：</b>${escapeHtml(input.customerName)}<br><b>邮箱：</b>${escapeHtml(input.email)}<br><b>手机号：</b>${escapeHtml(input.mobile||"未填写")}<br><b>项目类型：</b>${escapeHtml(input.projectType)}</p><p><b>需求摘要：</b>${escapeHtml(summary)}</p><p><a href="${escapeHtml(input.orderUrl)}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px">查看这笔订单</a></p></div>`
  });
}

export function technicalContactRequestMail(input:{orderNo:string;orderUrl:string;customerName:string;mobile:string;email:string;projectType:string;idea:string;isShowcase:boolean}){
  const to=ownerRecipient();if(!to)return Promise.resolve(false);
  const summary=input.idea.replace(/\s+/g," ").slice(0,500);
  const source=input.isShowcase?"公开示范订单":"客户订单";
  return sendMail({
    to,
    subject:`【5656AI 技术联系申请】${input.mobile} · ${input.orderNo}`,
    text:`客户申请技术人员联系。\n来源：${source}\n订单号：${input.orderNo}\n联系电话：${input.mobile}\n客户：${input.customerName}\n下单邮箱：${input.email||"未填写"}\n项目类型：${input.projectType}\n需求摘要：${summary}\n订单链接：${input.orderUrl}`,
    html:`<div style="font:14px/1.8 Arial;color:#334155;max-width:640px"><h2 style="color:#0f172a">客户申请技术人员联系</h2><p style="padding:14px 18px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px"><b>联系电话：</b><a href="tel:${escapeHtml(input.mobile)}" style="font-size:22px;color:#1d4ed8;font-weight:700">${escapeHtml(input.mobile)}</a><br><b>来源：</b>${source}</p><p><b>订单号：</b>${escapeHtml(input.orderNo)}<br><b>客户：</b>${escapeHtml(input.customerName)}<br><b>下单邮箱：</b>${escapeHtml(input.email||"未填写")}<br><b>项目类型：</b>${escapeHtml(input.projectType)}</p><p><b>需求摘要：</b>${escapeHtml(summary)}</p><p><a href="${escapeHtml(input.orderUrl)}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px">查看订单详情</a></p></div>`
  });
}

export function manualPaymentReviewMail(input:{success:boolean;orderNo:string;amountCents:number;tradeNo:string;reason?:string;reviewUrl?:string}){
  const to=ownerRecipient();if(!to)return Promise.resolve(false);
  const state=input.success?"核查成功":"核查失败，需要人工确认";
  const color=input.success?"#15803d":"#b45309";
  const action=!input.success&&input.reviewUrl?`<p><a href="${escapeHtml(input.reviewUrl)}" style="display:inline-block;padding:12px 20px;background:#b45309;color:#fff;text-decoration:none;border-radius:8px">审核并确认这笔订单</a></p><p style="color:#92400e;font-size:12px">链接 24 小时内有效。打开后还需再次点击确认，不会因邮件预览而自动放行。</p>`:"";
  return sendMail({
    to,
    subject:`【5656AI 支付核查${input.success?"成功":"失败"}】${input.orderNo}`,
    text:`${state}\n订单号：${input.orderNo}\n应付金额：${yuan(input.amountCents)}\n用户提供的支付宝订单号：${input.tradeNo}\n${input.reason?`结果说明：${input.reason}\n`:""}${input.reviewUrl?`人工确认链接：${input.reviewUrl}`:""}`,
    html:`<div style="font:14px/1.8 Arial;color:#334155;max-width:640px"><h2 style="color:${color}">${state}</h2><p><b>网站订单：</b>${escapeHtml(input.orderNo)}<br><b>应付金额：</b>${yuan(input.amountCents)}<br><b>用户提供的支付宝订单号：</b><span style="font-family:monospace;font-size:16px">${escapeHtml(input.tradeNo)}</span></p>${input.reason?`<p><b>结果说明：</b>${escapeHtml(input.reason)}</p>`:""}${action}</div>`
  });
}

export function ownerPaymentConfirmedMail(input:{orderNo:string;amountCents:number;tradeNo:string;source:"automatic"|"manual"}){
  const to=ownerRecipient();if(!to)return Promise.resolve(false);
  const source=input.source==="automatic"?"系统自动匹配":"人工确认";
  return sendMail({
    to,
    subject:`【5656AI 已付款】${yuan(input.amountCents)} · ${input.orderNo}`,
    text:`订单付款已确认。\n订单号：${input.orderNo}\n金额：${yuan(input.amountCents)}\n支付宝订单号：${input.tradeNo}\n确认方式：${source}`,
    html:`<div style="font:14px/1.8 Arial;color:#334155;max-width:620px"><h2 style="color:#15803d">订单付款已确认</h2><p><b>订单号：</b>${escapeHtml(input.orderNo)}<br><b>金额：</b><strong style="color:#15803d">${yuan(input.amountCents)}</strong><br><b>支付宝订单号：</b>${escapeHtml(input.tradeNo)}<br><b>确认方式：</b>${source}</p></div>`
  });
}
