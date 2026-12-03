import { toolCheckNote } from '@/lib/tool-checks';
import {
  relatedGuideTools,
  toolPrivacyNote,
  toolSeoName,
  type ToolDefinition,
  type ToolGuide,
} from '@kitolune/tool-registry';

export function ToolGuideSection({ tool, guide }: { tool: ToolDefinition; guide: ToolGuide }) {
  const related = relatedGuideTools(guide);
  return (
    <section className="tool-guide" aria-label={`About ${toolSeoName(tool)}`}>
      <div>
        <h2>What happens to your data</h2>
        <p>{toolPrivacyNote(tool)}</p>
        <p>
          <a href="/how-it-works/">How local processing works</a>
        </p>
        {guide.article ? (
          <p>
            <a href={guide.article.href}>{guide.article.title}</a>
          </p>
        ) : null}
      </div>
      {guide.questions?.length ? (
        <div>
          <h2>Common questions</h2>
          {guide.questions.map((item) => (
            <div key={item.question}>
              <h3>{item.question}</h3>
              <p>{item.answer}</p>
            </div>
          ))}
        </div>
      ) : null}
      {tool.limitations.length ? (
        <div>
          <h2>Good to know</h2>
          <ul>
            {tool.limitations.slice(0, 5).map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {related.length ? (
        <nav aria-label="Next steps">
          <h2>Next steps</h2>
          <ul>
            {related.map((item) => (
              <li key={item.id}>
                <a href={item.route}>{item.title}</a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </section>
  );
}

export function ToolInstructions({ tool, steps }: { tool: ToolDefinition; steps: string[] }) {
  const check = toolCheckNote(tool.id);
  return (
    <details className="tool-instructions">
      <summary>How to use {toolSeoName(tool)}</summary>
      <ol>
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {check ? <p className="tool-check">{check}</p> : null}
    </details>
  );
}
