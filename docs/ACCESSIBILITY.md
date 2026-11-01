# Accessibility and Browser Compatibility

## Standard
Target WCAG 2.2 AA across all released web flows. A canvas-driven PDF viewer still needs semantic controls, reading order and keyboard-accessible operations; `role=application` should not be the default.

## Behaviors
- Tab to all menus, file picker, page thumbnails, options, settings and export. Focus visible in dark/light/high contrast.
- Announce file loaded, page count, progress/error/completion in polite/appropriate live region. Users can cancel and retry without losing focus.
- Provide labels for page range, file list, reorder controls; support keyboard page reorder (up/down or move controls) instead of drag-only.
- Honor reduced motion and 200% zoom, ensure meaningful 4.5:1 normal text contrast, 3:1 UI components/large text where applicable; configurable editor zoom.
- Mobile touch/voice: sufficiently sized targets, no hover-only controls, safe areas, virtual keyboard handling, pinch zoom compatibility.
- Distinguish UI dark mode and document-preview darkness; avoid inaccessible inverted PDF text. Preserve originals.

## Validation
Automated Axe + Playwright audits, manual screen reader VoiceOver/NVDA where accessible, keyboard-only walkthrough, Android and iOS Safari manual checks, form error identification, touch target check, color contrast and forced colors. Document unsupported browser APIs with graceful nonfatal UI. Browser compatibility is not inferred from one Chromium test.
