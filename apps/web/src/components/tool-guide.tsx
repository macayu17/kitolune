import {
  relatedGuideTools,
  toolPrivacyNote,
  type ToolDefinition,
  type ToolGuide,
} from '@kitolune/tool-registry';

export function ToolGuideSection({ tool, guide }: { tool: ToolDefinition; guide: ToolGuide }) {
  const related = relatedGuideTools(guide);
  return (
    <section className="tool-guide" aria-label={`About ${tool.title}`}>
      <div>
        <h2>How to use {tool.title}</h2>
        <ol>
          {guide.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
      <div>
        <h2>What happens to your file</h2>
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
