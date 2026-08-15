import { requireRuntimeValue, runtimeValue } from "./runtime-env";

type PutOptions={httpMetadata?:{contentType?:string}};
type UploadBody=string|ArrayBuffer|Uint8Array|Blob|ReadableStream<Uint8Array>;

const encoder=new TextEncoder();

async function bytes(body:UploadBody) {
  if (typeof body==="string") return encoder.encode(body);
  if (body instanceof Uint8Array) return body;
  if (body instanceof ArrayBuffer) return new Uint8Array(body);
  if (body instanceof Blob) return new Uint8Array(await body.arrayBuffer());
  return new Uint8Array(await new Response(body).arrayBuffer());
}

function hex(value:ArrayBuffer) {
  return Array.from(new Uint8Array(value),byte=>byte.toString(16).padStart(2,"0")).join("");
}

function buffer(value:Uint8Array) {
  const copy=new Uint8Array(value.byteLength);
  copy.set(value);
  return copy.buffer;
}

async function sha256(value:string|Uint8Array) {
  const input=typeof value==="string"?encoder.encode(value):value;
  return hex(await crypto.subtle.digest("SHA-256",buffer(input)));
}

async function hmac(key:ArrayBuffer|Uint8Array,value:string) {
  const keyBuffer=key instanceof Uint8Array?buffer(key):key;
  const cryptoKey=await crypto.subtle.importKey("raw",keyBuffer,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return crypto.subtle.sign("HMAC",cryptoKey,buffer(encoder.encode(value)));
}

function encodedPath(key:string) {
  return `/${key.split("/").map(part=>encodeURIComponent(part)).join("/")}`;
}

export class OssStorage {
  private readonly bucket=requireRuntimeValue("OSS_BUCKET");
  private readonly endpoint=new URL(requireRuntimeValue("OSS_ENDPOINT"));
  private readonly region=runtimeValue("OSS_REGION")||"cn-hongkong";
  private readonly forcePathStyle=runtimeValue("OSS_FORCE_PATH_STYLE")==="true";
  private readonly accessKeyId=requireRuntimeValue("OSS_ACCESS_KEY_ID");
  private readonly accessKeySecret=requireRuntimeValue("OSS_ACCESS_KEY_SECRET");
  private readonly prefix=(runtimeValue("OSS_PREFIX")||"").replace(/^\/+|\/+$/g,"");

  private objectKey(key:string) {
    const clean=key.replace(/^\/+/,"");
    return this.prefix?`${this.prefix}/${clean}`:clean;
  }

  private requestUrl(path:string) {
    const host=this.forcePathStyle?this.endpoint.host:`${this.bucket}.${this.endpoint.host}`;
    const bucketPath=this.forcePathStyle?`/${encodeURIComponent(this.bucket)}`:"";
    return new URL(`${this.endpoint.protocol}//${host}${bucketPath}${path}`);
  }

  private async request(method:"GET"|"PUT"|"DELETE"|"HEAD",key:string,body?:Uint8Array,contentType?:string) {
    const path=encodedPath(this.objectKey(key));
    const url=this.requestUrl(path);
    const now=new Date();
    const amzDate=now.toISOString().replace(/[:-]|\.\d{3}/g,"");
    const date=amzDate.slice(0,8);
    const payloadHash=await sha256(body||new Uint8Array());
    const signedHeaders=contentType
      ? "content-type;host;x-amz-content-sha256;x-amz-date"
      : "host;x-amz-content-sha256;x-amz-date";
    const canonicalHeaders=[
      ...(contentType?[`content-type:${contentType}`]:[]),
      `host:${url.host}`,
      `x-amz-content-sha256:${payloadHash}`,
      `x-amz-date:${amzDate}`,
      "",
    ].join("\n");
    const canonicalRequest=[method,url.pathname,"",canonicalHeaders,signedHeaders,payloadHash].join("\n");
    const scope=`${date}/${this.region}/s3/aws4_request`;
    const stringToSign=`AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${await sha256(canonicalRequest)}`;
    const dateKey=await hmac(encoder.encode(`AWS4${this.accessKeySecret}`),date);
    const regionKey=await hmac(dateKey,this.region);
    const serviceKey=await hmac(regionKey,"s3");
    const signingKey=await hmac(serviceKey,"aws4_request");
    const signature=hex(await hmac(signingKey,stringToSign));
    const headers:Record<string,string>={
      authorization:`AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
      "x-amz-content-sha256":payloadHash,
      "x-amz-date":amzDate,
    };
    if (contentType) headers["content-type"]=contentType;
    const response=await fetch(url,{
      method,
      headers,
      body:body?buffer(body):undefined,
    });
    return response;
  }

  private async requireSuccess(response:Response,operation:string) {
    if (!response.ok) throw new Error(`OSS_${operation}_${response.status}`);
  }

  async put(key:string,body:UploadBody,options:PutOptions={}) {
    const value=await bytes(body);
    const response=await this.request("PUT",key,value,options.httpMetadata?.contentType||"application/octet-stream");
    await this.requireSuccess(response,"PUT");
  }

  async get(key:string) {
    const response=await this.request("GET",key);
    if (response.status===404) return null;
    await this.requireSuccess(response,"GET");
    const body=await response.arrayBuffer();
    return {
      body,
      size:body.byteLength,
      httpMetadata:{contentType:response.headers.get("content-type")||undefined},
    };
  }

  async delete(key:string) {
    const response=await this.request("DELETE",key);
    await this.requireSuccess(response,"DELETE");
  }

  async health() {
    const response=await this.request("HEAD",".health");
    await this.requireSuccess(response,"HEAD");
    return true;
  }
}

let storage:OssStorage|undefined;
export function getObjectStorage() {
  storage ||= new OssStorage();
  return storage;
}
