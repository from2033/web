import { notFound } from "next/navigation";

const INTERNAL_OPERATIONS_KEY="sniper";
export const OPERATIONS_ADMIN_BASE_PATH="/sniper";

export function operationsAdminBasePath(){return OPERATIONS_ADMIN_BASE_PATH;}
export function requireOperationsAdminPath(value:string){if(value!==INTERNAL_OPERATIONS_KEY)notFound();return OPERATIONS_ADMIN_BASE_PATH;}
