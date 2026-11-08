import { useEffect } from 'react';
import { DocsPage } from '@/components/docs/docs-page';
import { LiveArtifactDemo } from '@/components/live-artifact/live-artifact-demo';
import { CodeBlock } from '@/templates/kit/markdown';
import { LIVE_ARTIFACT, applyHead } from '@/seo/routes';

/* `/components/live-artifact`: a document the agent writes, streamed onto a sheet with an outline that fills in,
 * the raw Markdown one tab away, and a real file to download once it is done. */

const USAGE = `import { LiveArtifact } from '@/components/live-artifact';

export function Brief({ text, done, received, total }: { text: string; done: boolean; received: number; total?: number }) {
  return (
    <LiveArtifact
      title="Q3 retention brief"
      filename="q3-retention-brief.md"
      text={text}                 // the Markdown received so far
      streaming={!done}
      progress={total ? received / total : undefined} // omit it and the bar pulses
    />
  );
}`;

const TOOL = `import { parsePartialJson } from 'ai';

// The agent writes the document as the input of a tool, say writeDocument({ markdown }). Its input streams as
// JSON text: parse what has arrived and hand the markdown field to the artifact.
let callId: string | undefined;
let json = '';
for await (const part of result.fullStream) {
  if (part.type === 'tool-input-start' && part.toolName === 'writeDocument') {
    callId = part.id;
    json = '';
  } else if (part.type === 'tool-input-delta' && part.id === callId) {
    json += part.delta;
    const { value } = await parsePartialJson(json);
    if (value && typeof value === 'object' && 'markdown' in value && typeof value.markdown === 'string') setText(value.markdown);
  } else if (part.type === 'tool-call' && part.toolCallId === callId) {
    setDone(true);
  }
}`;

export function LiveArtifactPage() {
  useEffect(() => {
    applyHead(LIVE_ARTIFACT);
  }, []);

  return (
    <DocsPage
      title="Live Artifact: a document the agent writes as you watch"
      description="When the answer is something to keep, the agent writes a file instead of a long message. The Markdown streams onto a sheet that follows the end unless you scroll up, the outline fills in as each section starts, Source shows the raw text, and Download saves a real file once the stream is done."
      sections={[
        {
          id: 'preview',
          title: 'Preview',
          lead: 'The brief streams in. Scroll the sheet up to read: it stops following until you return to the end. Switch to Source, copy it, and download it when it reads Ready.',
          children: <LiveArtifactDemo />,
        },
        {
          id: 'usage',
          title: 'Usage',
          lead: 'Give it the text received so far. Download stays off while streaming, so a half-written file never reaches the disk.',
          children: <CodeBlock lang="tsx" title="brief.tsx" code={USAGE} />,
        },
        {
          id: 'tool-call',
          title: 'From a tool call',
          lead: 'With the AI SDK, the document is the input of a tool call. Its input arrives as partial JSON, so parse it on each delta and pass the Markdown field on.',
          children: <CodeBlock lang="ts" title="stream.ts" code={TOOL} />,
        },
      ]}
    />
  );
}
