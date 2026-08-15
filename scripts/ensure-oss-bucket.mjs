#!/usr/bin/env node
import process from "node:process";
import { CreateBucketCommand, HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";

const required=["OSS_ENDPOINT","OSS_BUCKET","OSS_ACCESS_KEY_ID","OSS_ACCESS_KEY_SECRET"];
for(const name of required)if(!process.env[name])throw new Error(`Missing ${name}`);
const client=new S3Client({
  endpoint:process.env.OSS_ENDPOINT,
  region:process.env.OSS_REGION||"cn-hongkong",
  forcePathStyle:process.env.OSS_FORCE_PATH_STYLE==="true",
  credentials:{accessKeyId:process.env.OSS_ACCESS_KEY_ID,secretAccessKey:process.env.OSS_ACCESS_KEY_SECRET},
});
try{
  await client.send(new HeadBucketCommand({Bucket:process.env.OSS_BUCKET}));
  console.log(JSON.stringify({status:"existing",bucket:process.env.OSS_BUCKET}));
}catch(error){
  const status=error?.$metadata?.httpStatusCode;
  if(status!==404&&status!==403)throw error;
  await client.send(new CreateBucketCommand({Bucket:process.env.OSS_BUCKET}));
  console.log(JSON.stringify({status:"created",bucket:process.env.OSS_BUCKET}));
}
