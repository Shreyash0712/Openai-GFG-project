import { createRoot } from "react-dom/client";
import { PenTool } from "lucide-react";
import { Studio } from "./Studio";
import { Camera } from "./Camera";
import "./style.css";

const joining = location.pathname === "/join";
const invitation = new URLSearchParams(location.hash.slice(1));
if (location.hash) history.replaceState(null, "", location.pathname);
export function Brand() {
  return (
    <div className="brand">
      <span>
        <PenTool size={22} />
      </span>
      PaperPilot
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  joining ? <Camera invitation={invitation} /> : <Studio />,
);
