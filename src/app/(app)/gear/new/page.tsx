import type { Metadata } from "next";
import { GearForm } from "@/components/gear-form";

export const metadata: Metadata = { title: "Add a drone or battery" };

export default async function NewGear({ searchParams }: PageProps<"/gear/new">) {
  return <GearForm type={(await searchParams).type === "battery" ? "battery" : "drone"} />;
}
