#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import pg from "pg";

const directory=path.resolve(process.argv[2]||"");
if(!directory)throw new Error("Usage: migrate-legacy-export.mjs <export-directory>");
const required=["DATABASE_URL","OSS_ENDPOINT","OSS_BUCKET","OSS_ACCESS_KEY_ID","OSS_ACCESS_KEY_SECRET"];
for(const name of required)if(!process.env[name])throw new Error(`Missing ${name}`);

const database=JSON.parse(await readFile(path.join(directory,"database.json"),"utf8"));
const objects=JSON.parse(await readFile(path.join(directory,"objects.json"),"utf8"));
const s3=new S3Client({
  endpoint:process.env.OSS_ENDPOINT,
  region:process.env.OSS_REGION||"cn-hongkong",
  forcePathStyle:process.env.OSS_FORCE_PATH_STYLE==="true",
  credentials:{accessKeyId:process.env.OSS_ACCESS_KEY_ID,secretAccessKey:process.env.OSS_ACCESS_KEY_SECRET},
});
const prefix=(process.env.OSS_PREFIX||"").replace(/^\/+|\/+$/g,"");
const objectKey=(key)=>prefix?`${prefix}/${key.replace(/^\/+/,"")}`:key;

for(const object of objects){
  let metadata={};
  try{metadata=typeof object.httpMetadata==="string"?JSON.parse(object.httpMetadata):object.httpMetadata||{};}catch{}
  await s3.send(new PutObjectCommand({
    Bucket:process.env.OSS_BUCKET,
    Key:objectKey(object.key),
    Body:await readFile(path.join(directory,"objects",object.blobId)),
    ContentType:metadata.contentType||"application/octet-stream",
  }));
}

const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:2});
const client=await pool.connect();
const tables=["orders","order_files","order_feedback","email_login_requests"];
const insertOnly=process.env.MIGRATION_INSERT_ONLY==="true";
try{
  await client.query("BEGIN");
  for(const table of tables){
    for(const row of database[table]||[]){
      const columns=Object.keys(row);
      const values=columns.map((column)=>row[column]);
      const names=columns.map((column)=>`"${column.replaceAll('"','""')}"`).join(",");
      const placeholders=columns.map((_,index)=>`$${index+1}`).join(",");
      const updates=columns.filter((column)=>column!=="id"&&column!=="email").map((column)=>`"${column.replaceAll('"','""')}"=EXCLUDED."${column.replaceAll('"','""')}"`).join(",");
      const conflict=table==="email_login_requests"?"email":"id";
      await client.query(`INSERT INTO "${table}" (${names}) VALUES (${placeholders}) ON CONFLICT ("${conflict}") DO ${!insertOnly&&updates?`UPDATE SET ${updates}`:"NOTHING"}`,values);
    }
  }
  for(const table of ["orders","order_files","order_feedback"]){
    await client.query(`SELECT setval(pg_get_serial_sequence('${table}','id'),COALESCE((SELECT MAX(id) FROM "${table}"),1),EXISTS(SELECT 1 FROM "${table}"))`);
  }
  await client.query("COMMIT");
}catch(error){
  await client.query("ROLLBACK");
  throw error;
}finally{
  client.release();
  await pool.end();
}

console.log(JSON.stringify({
  orders:database.orders?.length||0,
  orderFiles:database.order_files?.length||0,
  feedback:database.order_feedback?.length||0,
  objects:objects.length,
}));
