#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const source=path.resolve(process.argv[2]||"");
if(!source)throw new Error("Usage: upload-backup-to-oss.mjs <file>");
const required=["OSS_ENDPOINT","OSS_BUCKET","OSS_ACCESS_KEY_ID","OSS_ACCESS_KEY_SECRET"];
for(const name of required)if(!process.env[name])throw new Error(`Missing ${name}`);

const client=new S3Client({
  endpoint:process.env.OSS_ENDPOINT,
  region:process.env.OSS_REGION||"cn-hongkong",
  forcePathStyle:process.env.OSS_FORCE_PATH_STYLE==="true",
  credentials:{
    accessKeyId:process.env.OSS_ACCESS_KEY_ID,
    secretAccessKey:process.env.OSS_ACCESS_KEY_SECRET,
  },
});
const prefix=(process.env.OSS_PREFIX||"web-5656ai").replace(/^\/+|\/+$/g,"");
await client.send(new PutObjectCommand({
  Bucket:process.env.OSS_BUCKET,
  Key:`${prefix}/backups/postgres/${path.basename(source)}`,
  Body:await readFile(source),
  ContentType:"application/gzip",
}));
console.log(path.basename(source));
