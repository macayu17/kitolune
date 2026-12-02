'use client';

import type { ToolDefinition } from '@kitolune/tool-registry';
import {
  businessDocumentKinds,
  type BusinessDocumentKind,
} from '@kitolune/processing-core/business-documents';
import { converterFor } from '@kitolune/tool-registry/unit-converters';
import dynamic from 'next/dynamic';

// Each page loads only the interface it renders. Static imports here put every tool's code on every page.
const ScreenshotStudio = dynamic(() =>
  import('./screenshot-studio').then((m) => m.ScreenshotStudio),
);
const BusinessDocumentTool = dynamic(() =>
  import('./business-document-tool').then((m) => m.BusinessDocumentTool),
);
const BusinessCodeTool = dynamic(() =>
  import('./business-code-tool').then((m) => m.BusinessCodeTool),
);
const SignatureTool = dynamic(() => import('./signature-tool').then((m) => m.SignatureTool));
const FileBench = dynamic(() => import('./file-bench').then((m) => m.FileBench));
const ImageBench = dynamic(() => import('./image-bench').then((m) => m.ImageBench));
const FillFormTool = dynamic(() => import('./fill-form-tool').then((m) => m.FillFormTool));
const OcrTool = dynamic(() => import('./ocr-tool').then((m) => m.OcrTool));
const MediaBench = dynamic(() => import('./media-bench').then((m) => m.MediaBench));
const SpeechTool = dynamic(() => import('./speech-tool').then((m) => m.SpeechTool));
const ClockTool = dynamic(() => import('./clock-tool').then((m) => m.ClockTool));
const StringBench = dynamic(() => import('./string-bench').then((m) => m.StringBench));
const UnitConverter = dynamic(() => import('./unit-converter').then((m) => m.UnitConverter));
const BlankTool = dynamic(() => import('./batch-tools').then((m) => m.BlankTool));
const BookletTool = dynamic(() => import('./batch-tools').then((m) => m.BookletTool));
const CompareTool = dynamic(() => import('./batch-tools').then((m) => m.CompareTool));
const FlattenTool = dynamic(() => import('./batch-tools').then((m) => m.FlattenTool));
const GrayTool = dynamic(() => import('./batch-tools').then((m) => m.GrayTool));
const InsertTool = dynamic(() => import('./batch-tools').then((m) => m.InsertTool));
const MarginTool = dynamic(() => import('./batch-tools').then((m) => m.MarginTool));
const MixTool = dynamic(() => import('./batch-tools').then((m) => m.MixTool));
const ReportTool = dynamic(() => import('./batch-tools').then((m) => m.ReportTool));
const SignTool = dynamic(() => import('./batch-tools').then((m) => m.SignTool));
const SizeSplitTool = dynamic(() => import('./batch-tools').then((m) => m.SizeSplitTool));
const WordCountTool = dynamic(() => import('./batch-tools').then((m) => m.WordCountTool));
const FormatImagesTool = dynamic(() => import('./reference-tools').then((m) => m.FormatImagesTool));
const ImagePdfTool = dynamic(() => import('./reference-tools').then((m) => m.ImagePdfTool));
const InfoTool = dynamic(() => import('./reference-tools').then((m) => m.InfoTool));
const PdfTextExportTool = dynamic(() =>
  import('./reference-tools').then((m) => m.PdfTextExportTool),
);
const TextPdfTool = dynamic(() => import('./text-pdf-tool').then((m) => m.TextPdfTool));
const RepackTool = dynamic(() => import('./reference-tools').then((m) => m.RepackTool));

const reports = {
  'pdf-metadata': ['meta', 'Download report'],
  'pdf-page-size': ['sizes', 'Download sizes'],
  'pdf-font-inspector': ['fonts', 'Download font list'],
  'pdf-outline': ['outline', 'Download outline'],
} as const;

export function ToolBody({
  category,
  id,
  limitations,
  outputMime = 'text/plain',
  parameters,
}: {
  category: string;
  id: string;
  limitations: string[];
  outputMime?: string;
  parameters?: ToolDefinition['parameters'];
}) {
  if (id === 'signature-extractor') return <SignatureTool limitations={limitations} />;
  if (['qr-code-generator', 'vcard-qr', 'barcode-generator'].includes(id))
    return <BusinessCodeTool key={id} id={id} limitations={limitations} />;
  if (Object.hasOwn(businessDocumentKinds, id) || id === 'invoice-pdf')
    return (
      <BusinessDocumentTool
        key={id}
        kind={id === 'invoice-pdf' ? 'invoice-generator' : (id as BusinessDocumentKind)}
        limitations={limitations}
      />
    );
  if (id === 'screenshot-studio') return <ScreenshotStudio />;
  if (converterFor(id)) return <UnitConverter key={id} id={id} limitations={limitations} />;
  if (id === 'image-to-text' || id === 'ocr-pdf')
    return <OcrTool key={id} kind={id === 'ocr-pdf' ? 'pdf' : 'image'} limitations={limitations} />;
  if (category === 'media') return <MediaBench key={id} id={id} limitations={limitations} />;
  if (category === 'images') return <ImageBench id={id} limitations={limitations} />;
  if (category === 'files') return <FileBench id={id} limitations={limitations} />;
  if (id in reports) {
    const [kind, action] = reports[id as keyof typeof reports];
    return <ReportTool kind={kind} action={action} limitations={limitations} />;
  }
  if (id === 'fill-pdf-form') return <FillFormTool limitations={limitations} />;
  if (id === 'pdf-word-count') return <WordCountTool limitations={limitations} />;
  if (id === 'pdf-margins') return <MarginTool limitations={limitations} />;
  if (id === 'booklet-pdf') return <BookletTool limitations={limitations} />;
  if (id === 'alternate-mix-pdf') return <MixTool limitations={limitations} />;
  if (id === 'sign-pdf') return <SignTool limitations={limitations} />;
  if (id === 'flatten-pdf') return <FlattenTool limitations={limitations} />;
  if (id === 'insert-blank-pdf') return <InsertTool limitations={limitations} />;
  if (id === 'remove-blank-pdf-pages') return <BlankTool limitations={limitations} />;
  if (id === 'split-pdf-by-size') return <SizeSplitTool limitations={limitations} />;
  if (id === 'pdf-grayscale-preview') return <GrayTool limitations={limitations} />;
  if (id === 'compare-pdfs') return <CompareTool limitations={limitations} />;
  if (id === 'compress-pdf')
    return <RepackTool kind="repack" action="Compress PDF" limitations={limitations} />;
  if (id === 'repair-pdf')
    return <RepackTool kind="repair" action="Repair PDF" limitations={limitations} />;
  if (id === 'edit-pdf-info') return <InfoTool limitations={limitations} />;
  if (id === 'text-to-speech') return <SpeechTool limitations={limitations} />;
  const clockMode = {
    stopwatch: 'stopwatch',
    timer: 'countdown',
    'countdown-timer': 'date-countdown',
    'pomodoro-timer': 'pomodoro',
    'world-clock': 'world-clock',
    metronome: 'metronome',
  } as const;
  if (id in clockMode)
    return (
      <ClockTool
        key={id}
        mode={clockMode[id as keyof typeof clockMode]}
        limitations={limitations}
      />
    );
  const exportFormat = {
    'pdf-to-markdown': 'markdown',
    'pdf-to-html': 'html',
    'pdf-to-word': 'docx',
    'local-pdf-summary': 'summary',
  } as const;
  if (id in exportFormat)
    return (
      <PdfTextExportTool
        key={id}
        format={exportFormat[id as keyof typeof exportFormat]}
        limitations={limitations}
      />
    );
  const documentSource = {
    'markdown-to-pdf': 'markdown',
    'html-to-pdf': 'html',
    'csv-to-pdf': 'csv',
  } as const;
  if (id in documentSource)
    return (
      <TextPdfTool
        key={id}
        source={documentSource[id as keyof typeof documentSource]}
        limitations={limitations}
      />
    );
  if (id === 'png-to-pdf')
    return (
      <ImagePdfTool accept="image/png,.png" label="Choose PNG images" limitations={limitations} />
    );
  if (id === 'jpg-to-pdf')
    return (
      <ImagePdfTool
        accept="image/jpeg,.jpg,.jpeg"
        label="Choose JPEG images"
        limitations={limitations}
      />
    );
  if (id === 'webp-to-pdf')
    return (
      <ImagePdfTool
        accept="image/webp,.webp"
        label="Choose WebP images"
        limitations={limitations}
        webp
      />
    );
  if (id === 'pdf-to-png')
    return <FormatImagesTool limitations={limitations} initialFormat="image/png" />;
  if (id === 'pdf-to-jpg')
    return <FormatImagesTool limitations={limitations} initialFormat="image/jpeg" />;
  return (
    <StringBench
      id={id}
      limitations={limitations}
      outputMime={outputMime}
      parameters={parameters}
      calculation={id !== 'utm-builder' && (category === 'utilities' || category === 'business')}
      business={id !== 'utm-builder' && (category === 'business' || id === 'simple-interest')}
    />
  );
}
