"use client";

import { ButtonLink } from "@/components/ui/button";
import { track } from "@/lib/analytics";

export function TryAgentLink() {
  return (
    <ButtonLink
      href="#demo"
      variant="secondary"
      onClick={() => track("try_agent_click")}
    >
      Try my agent
    </ButtonLink>
  );
}
