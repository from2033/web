import { env } from "cloudflare:workers";

const encoder=new TextEncoder();
function hex(buffer:ArrayBuffer){return Array.from(new Uint8Array(buffer),(byte)=>byte.toString(16).padStart(2,"0")).join("");}
export async function hashSecret(secret:string){return hex(await crypto.subtle.digest("SHA-256",encoder.encode(secret)));}
export function randomSecret(){const bytes=crypto.getRandomValues(new Uint8Array(32));return Array.from(bytes,(byte)=>byte.toString(16).padStart(2,"0")).join("");}
function safeEqual(a:string,b:string){if(a.length!==b.length)return false;let value=0;for(let i=0;i<a.length;i++)value|=a.charCodeAt(i)^b.charCodeAt(i);return value===0;}
function tokenHash(){const value=env as unknown as Record<string,string|undefined>;return value.CODEX_WORKER_TOKEN_HASH||process.env.CODEX_WORKER_TOKEN_HASH||"";}
export async function isWorker(request:Request){const auth=request.headers.get("authorization")||"";const token=auth.startsWith("Bearer ")?auth.slice(7):"";return Boolean(token&&tokenHash()&&safeEqual(await hashSecret(token),tokenHash()));}
export async function validLease(hash:string|null,token:string|null){return Boolean(hash&&token&&safeEqual(await hashSecret(token),hash));}
export const QUEUE_PROTOCOL_VERSION="web-prototype-v1";
export const QUEUE_POLICY_VERSION="2026-07-17.1";
