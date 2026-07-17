import type { Metadata } from "next";
import { AccountClient } from "./account-client";
export const metadata:Metadata={title:"找回我的订单",description:"通过邮箱免密登录，查看 5656AI 体验订单。",robots:{index:false,follow:false}};
export default function AccountPage(){return <AccountClient/>;}
