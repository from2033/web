const encoder=new TextEncoder();
type TokenKind="magic"|"session";
type Payload={email:string;exp:number;kind:TokenKind;nonce:string};
function secret(){const value=process.env.EMAIL_AUTH_SECRET?.trim();if(!value)throw new Error("email_auth_not_configured");return value;}
function base64url(bytes:Uint8Array){let binary="";for(const byte of bytes)binary+=String.fromCharCode(byte);return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");}
function decode(value:string){const normalized=value.replace(/-/g,"+").replace(/_/g,"/");const binary=atob(normalized+"=".repeat((4-normalized.length%4)%4));return Uint8Array.from(binary,(char)=>char.charCodeAt(0));}
async function signingKey(usages:KeyUsage[]){return crypto.subtle.importKey("raw",encoder.encode(secret()),{name:"HMAC",hash:"SHA-256"},false,usages);}
async function signature(value:string){const key=await signingKey(["sign"]);return base64url(new Uint8Array(await crypto.subtle.sign("HMAC",key,encoder.encode(value))));}
export async function createEmailToken(email:string,kind:TokenKind,seconds:number){const payload:Payload={email:email.toLowerCase(),kind,exp:Math.floor(Date.now()/1000)+seconds,nonce:crypto.randomUUID()};const body=base64url(encoder.encode(JSON.stringify(payload)));return `${body}.${await signature(body)}`;}
export async function verifyEmailToken(token:string,kind:TokenKind){try{const [body,proof,...rest]=token.split(".");if(!body||!proof||rest.length)return null;const key=await signingKey(["verify"]);if(!(await crypto.subtle.verify("HMAC",key,decode(proof),encoder.encode(body))))return null;const payload=JSON.parse(new TextDecoder().decode(decode(body))) as Payload;if(payload.kind!==kind||payload.exp<Math.floor(Date.now()/1000)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email))return null;return payload;}catch{return null;}}
export function cookieToken(request:Request){const match=request.headers.get("cookie")?.match(/(?:^|;\s*)web_session=([^;]+)/);return match?decodeURIComponent(match[1]):"";}
