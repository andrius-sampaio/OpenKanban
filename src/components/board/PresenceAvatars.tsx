import { useCollabStore } from "@/store/collab-store";
import { Avatar } from "@/components/ui/avatar";
import { memberColor } from "@/lib/cn";

function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?";
}

export function PresenceAvatars() {
  const users = useCollabStore((s) => s.onlineUsers);
  if (users.length === 0) return null;

  return (
    <div
      className="flex items-center -space-x-1.5 rounded-md px-1 py-1"
      title={`Online: ${users.map((u) => u.name).join(", ")}`}
    >
      {users.slice(0, 4).map((u) => (
        <span key={u.userId} className="relative rounded-full ring-2 ring-black/20">
          <Avatar initials={initialsOf(u.name)} color={memberColor(u.name)} size="sm" />
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-trello-navy bg-green-400" />
        </span>
      ))}
      {users.length > 4 && (
        <span className="grid h-6 w-6 place-items-center rounded-full bg-white/25 text-[10px] font-bold text-white">
          +{users.length - 4}
        </span>
      )}
    </div>
  );
}
