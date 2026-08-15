import catalog from "@/showcases/social-catalog.json";

export type ShowcaseCatalogItem = (typeof catalog)[number] & {caseUrl:string};

export const showcaseCatalog:ShowcaseCatalogItem[]=catalog.map(item=>({
  ...item,
  caseUrl:`/cases/${item.slug}`,
}));

export function getShowcaseCatalogItem(slug:string){
  return showcaseCatalog.find(item=>item.slug===slug)||null;
}
