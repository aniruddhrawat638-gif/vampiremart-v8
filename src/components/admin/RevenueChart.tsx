"use client";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
export default function RevenueChart({ data }: { data: { day: string; revenue: number }[] }) {
  return (<div style={{ width: "100%", height: 240 }}><ResponsiveContainer><BarChart data={data}>
    <XAxis dataKey="day" stroke="#888" fontSize={11} /><YAxis stroke="#888" fontSize={11} />
    <Tooltip contentStyle={{ background: "#111", border: "1px solid #333" }} /><Bar dataKey="revenue" fill="#c9a24b" /></BarChart></ResponsiveContainer></div>);
}
