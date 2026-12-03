import { getTool } from '@kitolune/tool-registry';
import { ToolIllustration } from '@/components/tool-illustration';
import { informationMetadata } from '@/lib/seo-metadata';

export const metadata = informationMetadata(
  '/students/',
  'Student toolkit: scans to PDF, portal size limits, notes',
  'Free tools for college students: turn page photos into one PDF, get files under a portal’s size limit, resize exam photos and signatures, and make notes from slides. Nothing is uploaded.',
);

// Grouped by the job a student is trying to finish, not by file type.
const sections: Array<{ title: string; note: string; tools: Array<[string, string]> }> = [
  {
    title: 'Submit an assignment',
    note: 'From photos of your notebook to one file the portal accepts.',
    tools: [
      ['scans-to-pdf', 'Photos of handwritten pages → one clean, numbered PDF'],
      ['pdf-size-limit', 'The portal says “max 2 MB”? Make it fit'],
      ['merge-pdf', 'Join the cover page, answers and annexures'],
      ['images-to-pdf', 'Screenshots or diagrams → PDF'],
    ],
  },
  {
    title: 'Fill an exam or college form',
    note: 'Get the photo, signature and documents to the exact size the form asks for.',
    tools: [
      ['exam-photo-resizer', 'Photo and signature in the right pixels and KB'],
      ['image-compress', 'Make any image smaller'],
      ['compress-pdf', 'Shrink a certificate or marksheet PDF'],
    ],
  },
  {
    title: 'Study',
    note: 'Turn what you were given into something you can revise from.',
    tools: [
      ['slides-to-notes', 'Lecture slides → editable notes'],
      ['ocr-pdf', 'Copy text out of a scanned PDF'],
      ['image-to-text', 'Copy text from a photo of the board'],
      ['pdf-to-word', 'Edit a PDF in Word'],
      ['word-counter', 'Check an essay against the word limit'],
      ['pomodoro-timer', 'Focus in 25-minute blocks'],
    ],
  },
];

export default function StudentsPage() {
  return (
    <main className="site-container students-page">
      <header className="students-hero">
        <h1>Student toolkit</h1>
        <p>
          The file jobs that come up every semester, done in your browser. Your notes, marksheets
          and photos are not uploaded, and there is no account or watermark.
        </p>
      </header>
      {sections.map((section) => (
        <section key={section.title} className="students-section">
          <h2>{section.title}</h2>
          <p className="text-muted">{section.note}</p>
          <ul>
            {section.tools.map(([id, job]) => {
              const tool = getTool(id);
              if (!tool) return null;
              return (
                <li key={id}>
                  <a href={tool.route}>
                    <ToolIllustration id={tool.id} category={tool.category} sizes="56px" />
                    <span>
                      <strong>{tool.title}</strong>
                      <span>{job}</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </main>
  );
}
