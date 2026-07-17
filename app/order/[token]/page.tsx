import type { Metadata } from "next";
import { OrderStatus } from "./status-client";

export const metadata:Metadata={title:"体验订单",description:"查看1元体验订单、付款状态、页面原型和开发规划。",robots:{index:false,follow:false}};
export default async function OrderPage({params}:{params:Promise<{token:string}>}){const {token}=await params;return <OrderStatus token={token} qrImageUrl={process.env.ALIPAY_QR_IMAGE_URL||""}/>;}
