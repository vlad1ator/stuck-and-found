import type { Metadata } from "next";
import Wall from "@/components/Wall";

export const metadata: Metadata = {
  title: "Room Radar",
};

export default function WallPage() {
  return <Wall />;
}
