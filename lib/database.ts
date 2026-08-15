import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { requireRuntimeValue } from "./runtime-env";

type RunResult = { success:true; meta:{ changes:number; last_row_id:number|null } };
type AllResult<T> = { success:true; results:T[] };
type Queryable = Pick<Pool|PoolClient,"query">;

function postgresSql(sql:string) {
  let index=0;
  return sql.replace(/\?/g,()=>`$${++index}`);
}

function normalizeRow<T extends QueryResultRow>(row:T):T {
  const result={...row} as Record<string,unknown>;
  for (const [key,value] of Object.entries(result)) {
    if (value instanceof Date) result[key]=value.toISOString();
  }
  return result as T;
}

class PgPrepared {
  private values:unknown[]=[];

  constructor(private readonly database:PgDatabase,readonly sql:string) {}

  bind(...values:unknown[]) {
    const statement=new PgPrepared(this.database,this.sql);
    statement.values=values;
    return statement;
  }

  private async query<T extends QueryResultRow>(target:Queryable,returningId=false) {
    let text=postgresSql(this.sql);
    if (returningId && /^\s*INSERT\s+INTO\s+(orders|order_files|order_feedback)\b/i.test(text) && !/\bRETURNING\b/i.test(text)) {
      text += " RETURNING id";
    }
    return target.query<T>(text,this.values);
  }

  async first<T extends QueryResultRow=QueryResultRow>() {
    const result=await this.database.withConnection(target=>this.query<T>(target));
    return result.rows[0]?normalizeRow(result.rows[0]):null;
  }

  async all<T extends QueryResultRow=QueryResultRow>():Promise<AllResult<T>> {
    const result=await this.database.withConnection(target=>this.query<T>(target));
    return {success:true,results:result.rows.map(normalizeRow)};
  }

  async run():Promise<RunResult> {
    return this.database.withConnection(target=>this.runWith(target));
  }

  async runWith(target:Queryable):Promise<RunResult> {
    const result=await this.query(target,true);
    const id=(result.rows[0] as {id?:number|string}|undefined)?.id;
    return {
      success:true,
      meta:{
        changes:result.rowCount||0,
        last_row_id:id===undefined?null:Number(id),
      },
    };
  }
}

export class PgDatabase {
  private readonly connectionString:string;

  constructor(connectionString=requireRuntimeValue("DATABASE_URL")) {
    this.connectionString=connectionString;
  }

  private pool() {
    return new Pool({
      connectionString:this.connectionString,
      max:1,
      idleTimeoutMillis:1_000,
      connectionTimeoutMillis:5_000,
      application_name:"web-5656ai",
    });
  }

  async withConnection<T>(operation:(target:Queryable)=>Promise<T>) {
    const pool=this.pool();
    try {
      return await operation(pool);
    } finally {
      await pool.end();
    }
  }

  prepare(sql:string) {
    return new PgPrepared(this,sql);
  }

  async batch(statements:PgPrepared[]) {
    const pool=this.pool();
    const client=await pool.connect();
    try {
      await client.query("BEGIN");
      const results=[];
      for (const statement of statements) results.push(await statement.runWith(client));
      await client.query("COMMIT");
      return results;
    } catch (error) {
      await client.query("ROLLBACK").catch(()=>undefined);
      throw error;
    } finally {
      client.release();
      await pool.end();
    }
  }

  async health() {
    return this.withConnection(async target=>{
      const result=await target.query<{ok:number}>("SELECT 1 AS ok");
      return result.rows[0]?.ok===1;
    });
  }
}

let database:PgDatabase|undefined;
export function getDatabase() {
  database ||= new PgDatabase();
  return database;
}
