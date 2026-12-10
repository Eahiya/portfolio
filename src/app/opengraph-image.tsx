import { profile } from "@/data/profile";
import { ogCard, ogSize } from "@/lib/og";

export const alt = `${profile.name}, #${profile.number} — ${profile.role}`;
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    kicker: `Portfolio · ${profile.location.split(",")[0]}`,
    title: profile.name,
    sub: profile.role,
    big: true,
  });
}
