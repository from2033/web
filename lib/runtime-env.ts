export function runtimeValue(name:string) {
  return process.env[name];
}

export function requireRuntimeValue(name:string) {
  const value = runtimeValue(name);
  if (!value) throw new Error(`missing_runtime_value:${name}`);
  return value;
}
