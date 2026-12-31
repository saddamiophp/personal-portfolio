import { AgentDemo } from "@/components/demo/agent-demo";
import { Section } from "@/components/ui/section";
import { demo } from "@/content/demo";
import { social } from "@/content/social";
import { replayIdsFromFiles } from "@/lib/demo-ui/client";

const repoUrl = social.find((s) => s.kind === "github")?.url;

export function Demo() {
  return (
    <Section id="demo" eyebrow="Live demo" title="Try my agent">
      <AgentDemo
        suggestedPrompts={demo.suggestedPrompts}
        replayIds={replayIdsFromFiles(demo.replayFiles)}
        repoUrl={repoUrl?.startsWith("http") ? repoUrl : undefined}
      />
    </Section>
  );
}
